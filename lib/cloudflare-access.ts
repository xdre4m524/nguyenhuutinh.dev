import { env as workerEnv } from 'cloudflare:workers';

import fallbackSocials from './default-socials.json';
import type { SocialLink } from './site-config';
import { SOCIALS_KV_KEY, normalizeSocials } from './socials-schema';

export type SocialsWorkerEnv = {
  SOCIALS_KV?: KVNamespace;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
};

type JwtHeader = {
  alg?: unknown;
  kid?: unknown;
};

type JwtPayload = {
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  iss?: unknown;
  email?: unknown;
};

type AccessJwk = JsonWebKey & {
  kid?: string;
  kty?: string;
};

type JwksResponse = {
  keys?: AccessJwk[];
};

const JWKS_TTL_MS = 5 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 60;

let cachedJwks: {
  teamDomain: string;
  fetchedAt: number;
  keys: AccessJwk[];
} | null = null;

export function getSocialsEnv(): SocialsWorkerEnv {
  return workerEnv as unknown as SocialsWorkerEnv;
}

export function getMissingLiveConfig(env: SocialsWorkerEnv): string[] {
  const missing: string[] = [];
  if (!env.SOCIALS_KV) missing.push('SOCIALS_KV');
  if (!env.CF_ACCESS_TEAM_DOMAIN?.trim()) missing.push('CF_ACCESS_TEAM_DOMAIN');
  if (!env.CF_ACCESS_AUD?.trim()) missing.push('CF_ACCESS_AUD');
  return missing;
}

export async function readLiveSocials(
  env: SocialsWorkerEnv,
): Promise<{ socials: SocialLink[]; source: 'kv' | 'static' }> {
  if (env.SOCIALS_KV) {
    try {
      const raw = await env.SOCIALS_KV.get(SOCIALS_KV_KEY);
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return { socials: normalizeSocials(parsed), source: 'kv' };
        }
      }
    } catch {
      // Fall through to bundled static seed.
    }
  }

  return { socials: normalizeSocials(fallbackSocials), source: 'static' };
}

function normalizeTeamDomain(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
    const binary = atob(padded);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function decodeJsonSegment<T>(segment: string): T | null {
  const bytes = base64UrlToUint8Array(segment);
  if (!bytes) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export function extractAccessJwt(request: Request): string | null {
  const headerToken = request.headers.get('Cf-Access-Jwt-Assertion')?.trim();
  if (headerToken) return headerToken;

  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith('CF_Authorization=')) {
      const value = trimmed.slice('CF_Authorization='.length).trim();
      if (value) {
        try {
          return decodeURIComponent(value);
        } catch {
          return value;
        }
      }
    }
  }
  return null;
}

async function loadJwks(
  teamDomain: string,
  forceRefresh = false,
): Promise<AccessJwk[]> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedJwks &&
    cachedJwks.teamDomain === teamDomain &&
    now - cachedJwks.fetchedAt < JWKS_TTL_MS
  ) {
    return cachedJwks.keys;
  }

  const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(
      `Failed to fetch Cloudflare Access public keys (HTTP ${response.status}).`,
    );
  }

  const data = (await response.json()) as JwksResponse;
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedJwks = { teamDomain, fetchedAt: now, keys };
  return keys;
}

export type AccessAuthResult =
  | { ok: true; email: string | null }
  | { ok: false; status: number; error: string };

export async function verifyCloudflareAccessJwt(
  request: Request,
  env: SocialsWorkerEnv,
): Promise<AccessAuthResult> {
  const token = extractAccessJwt(request);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Missing Cloudflare Access authentication.',
    };
  }

  const teamDomain = normalizeTeamDomain(env.CF_ACCESS_TEAM_DOMAIN ?? '');
  const expectedAud = (env.CF_ACCESS_AUD ?? '').trim();
  if (!teamDomain || !expectedAud) {
    return {
      ok: false,
      status: 503,
      error: 'Cloudflare Access verification env vars are not configured.',
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Malformed access token.' };
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const header = decodeJsonSegment<JwtHeader>(headerPart);
  const payload = decodeJsonSegment<JwtPayload>(payloadPart);
  const signatureBytes = base64UrlToUint8Array(signaturePart);

  if (
    !header ||
    !payload ||
    !signatureBytes ||
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    !header.kid
  ) {
    return { ok: false, status: 401, error: 'Invalid access token header.' };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    return {
      ok: false,
      status: 401,
      error:
        'Cloudflare Access session expired. Reload the page to sign in again.',
    };
  }

  if (
    typeof payload.nbf === 'number' &&
    payload.nbf > nowSeconds + CLOCK_SKEW_SECONDS
  ) {
    return { ok: false, status: 401, error: 'Access token is not active yet.' };
  }

  const expectedIssuer = `https://${teamDomain}`;
  if (payload.iss !== expectedIssuer) {
    return { ok: false, status: 403, error: 'Invalid access token issuer.' };
  }

  const audiences = Array.isArray(payload.aud)
    ? payload.aud
    : typeof payload.aud === 'string'
      ? [payload.aud]
      : [];
  if (!audiences.includes(expectedAud)) {
    return { ok: false, status: 403, error: 'Invalid access token audience.' };
  }

  let keys: AccessJwk[];
  try {
    keys = await loadJwks(teamDomain, false);
  } catch (error) {
    console.error('[cloudflare-access] loadJwks failed:', error);
    return {
      ok: false,
      status: 502,
      error: 'Could not verify Cloudflare Access signing keys.',
    };
  }

  let matchingJwk = keys.find(
    (item) => item.kid === header.kid && item.kty === 'RSA',
  );
  if (!matchingJwk) {
    try {
      keys = await loadJwks(teamDomain, true);
      matchingJwk = keys.find(
        (item) => item.kid === header.kid && item.kty === 'RSA',
      );
    } catch (error) {
      console.error('[cloudflare-access] loadJwks refresh failed:', error);
      return {
        ok: false,
        status: 502,
        error: 'Could not refresh Cloudflare Access signing keys.',
      };
    }
  }

  if (!matchingJwk) {
    return { ok: false, status: 401, error: 'Unknown signing key.' };
  }

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchingJwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const signingInput = new TextEncoder().encode(
      `${headerPart}.${payloadPart}`,
    );
    const verified = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBytes,
      signingInput,
    );
    if (!verified) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid access token signature.',
      };
    }
  } catch {
    return { ok: false, status: 401, error: 'Failed to verify access token.' };
  }

  const email = typeof payload.email === 'string' ? payload.email : null;
  return { ok: true, email };
}
