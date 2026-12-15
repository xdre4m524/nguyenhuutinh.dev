'use client';

import { useEffect, useState } from 'react';

import { siteConfig, type SocialLink } from '@/lib/site-config';
import { normalizeSocials } from '@/lib/socials-schema';

const LIVE_API_URL = '/api/socials';

async function fetchJsonArray(
  url: string,
  cache: RequestCache,
  signal: AbortSignal,
): Promise<unknown[] | null> {
  const response = await fetch(url, { cache, signal });
  if (!response.ok) return null;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) return null;
  const data: unknown = await response.json();
  return Array.isArray(data) ? data : null;
}

/**
 * Loads social links from /api/socials (Cloudflare KV with server-side seed fallback).
 */
export function useSocials(): SocialLink[] {
  const [socials, setSocials] = useState<SocialLink[]>(() => [
    ...siteConfig.socials,
  ]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const liveData = await fetchJsonArray(
          LIVE_API_URL,
          'no-store',
          controller.signal,
        );
        if (liveData !== null) {
          setSocials(normalizeSocials(liveData));
        }
      } catch {
        // Keep the config fallback on any error (offline, 404, bad JSON).
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  return socials;
}
