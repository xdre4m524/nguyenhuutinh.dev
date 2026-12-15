import {
  getMissingLiveConfig,
  getSocialsEnv,
  readLiveSocials,
  verifyCloudflareAccessJwt,
} from '@/lib/cloudflare-access';
import { SOCIALS_KV_KEY, validateSocialsPayload } from '@/lib/socials-schema';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 32 * 1024;
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE_HEADERS });
}

function isLocalDevMode() {
  return process.env.NODE_ENV === 'development';
}

export async function GET(request: Request) {
  const env = getSocialsEnv();
  const missing = getMissingLiveConfig(env);
  const devMode = isLocalDevMode();

  let email: string | null = null;
  if (!devMode) {
    if (missing.length > 0) {
      return jsonResponse(
        {
          error: `Worker is missing required settings: ${missing.join(', ')}.`,
          missing,
        },
        503,
      );
    }

    const auth = await verifyCloudflareAccessJwt(request, env);
    if (!auth.ok) {
      return jsonResponse({ error: auth.error }, auth.status);
    }
    email = auth.email;
  } else {
    email = 'local-dev';
  }

  const { socials, source } = await readLiveSocials(env);

  return jsonResponse({
    liveStorage: true,
    configured: devMode ? Boolean(env.SOCIALS_KV) : missing.length === 0,
    devMode,
    missing,
    source,
    email,
    socials,
  });
}

export async function PUT(request: Request) {
  const requestOrigin = request.headers.get('Origin');
  const expectedOrigin = new URL(request.url).origin;
  if (!requestOrigin || requestOrigin !== expectedOrigin) {
    return jsonResponse({ error: 'Cross-origin request rejected.' }, 403);
  }

  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse(
      { error: 'Content-Type must be application/json.' },
      415,
    );
  }

  const env = getSocialsEnv();
  const devMode = isLocalDevMode();

  if (!env.SOCIALS_KV) {
    return jsonResponse(
      {
        error: 'Worker is missing SOCIALS_KV binding.',
        missing: getMissingLiveConfig(env),
      },
      503,
    );
  }

  let email: string | null = null;
  if (!devMode) {
    const missing = getMissingLiveConfig(env);
    if (missing.length > 0) {
      return jsonResponse(
        {
          error: `Worker is missing required settings: ${missing.join(', ')}.`,
          missing,
        },
        503,
      );
    }

    const auth = await verifyCloudflareAccessJwt(request, env);
    if (!auth.ok) {
      return jsonResponse({ error: auth.error }, auth.status);
    }
    email = auth.email;
  } else {
    email = 'local-dev';
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Payload is too large.' }, 413);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const candidate =
    parsedBody &&
    typeof parsedBody === 'object' &&
    !Array.isArray(parsedBody) &&
    'socials' in parsedBody
      ? (parsedBody as { socials: unknown }).socials
      : parsedBody;

  const validated = validateSocialsPayload(candidate);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const savedAt = new Date().toISOString();
  await env.SOCIALS_KV.put(SOCIALS_KV_KEY, JSON.stringify(validated.items));

  return jsonResponse({
    ok: true,
    savedAt,
    email,
    socials: validated.items,
  });
}
