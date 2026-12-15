import type { SocialLink, SocialType } from './site-config';

export const SOCIALS_KV_KEY = 'socials';
export const MAX_SOCIAL_LINKS = 50;
export const MAX_URL_LENGTH = 500;
export const MAX_LABEL_LENGTH = 80;

export const VALID_SOCIAL_TYPES = [
  'facebook',
  'tiktok',
  'discord',
  'onlyfans',
  'github',
  'youtube',
  'instagram',
  'twitter',
  'telegram',
  'zalo',
  'email',
  'website',
  'custom',
] as const satisfies readonly SocialType[];

const knownTypes = new Set<string>(VALID_SOCIAL_TYPES);
const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:', 'tel:']);
const PLAIN_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isSocialType(value: unknown): value is SocialType {
  return typeof value === 'string' && knownTypes.has(value);
}

export function sanitizeSocialUrl(
  type: SocialType,
  rawUrl: string,
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;

  const candidate =
    type === 'email' && PLAIN_EMAIL_RE.test(trimmed)
      ? `mailto:${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return null;
    return candidate;
  } catch {
    return null;
  }
}

export function normalizeSocials(raw: unknown): SocialLink[] {
  if (!Array.isArray(raw)) return [];
  const items: SocialLink[] = [];

  for (const entry of raw) {
    if (items.length >= MAX_SOCIAL_LINKS) break;
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const type: SocialType = isSocialType(record.type) ? record.type : 'custom';
    const rawUrl = typeof record.url === 'string' ? record.url : '';
    const url = sanitizeSocialUrl(type, rawUrl);
    if (!url) continue;

    const rawLabel =
      typeof record.label === 'string' ? record.label.trim() : '';
    const label = rawLabel ? rawLabel.slice(0, MAX_LABEL_LENGTH) : undefined;
    items.push(label ? { type, url, label } : { type, url });
  }

  return items;
}

export type SocialsValidationResult =
  | { ok: true; items: SocialLink[] }
  | { ok: false; error: string };

export function validateSocialsPayload(raw: unknown): SocialsValidationResult {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Social links payload must be an array.' };
  }

  if (raw.length > MAX_SOCIAL_LINKS) {
    return {
      ok: false,
      error: `At most ${MAX_SOCIAL_LINKS} links are allowed.`,
    };
  }

  const items: SocialLink[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const entry = raw[index];
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: `Link #${index + 1} is invalid.` };
    }

    const record = entry as Record<string, unknown>;
    const type: SocialType = isSocialType(record.type) ? record.type : 'custom';
    const rawUrl = typeof record.url === 'string' ? record.url.trim() : '';
    if (!rawUrl) continue;

    const url = sanitizeSocialUrl(type, rawUrl);
    if (!url) {
      return {
        ok: false,
        error: `Link #${index + 1} has an invalid URL (use https://, http://, mailto:, or tel:).`,
      };
    }

    const rawLabel =
      typeof record.label === 'string' ? record.label.trim() : '';
    if (rawLabel.length > MAX_LABEL_LENGTH) {
      return {
        ok: false,
        error: `Link #${index + 1} label exceeds ${MAX_LABEL_LENGTH} characters.`,
      };
    }

    items.push(rawLabel ? { type, url, label: rawLabel } : { type, url });
  }

  return { ok: true, items };
}
