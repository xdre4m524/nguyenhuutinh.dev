'use client';

import { useEffect, useState } from 'react';

export type RenderQuality = 'high' | 'medium' | 'low';

function detectIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 760;
  return coarse || narrow;
}

function detectInitialQuality(): RenderQuality {
  if (typeof window === 'undefined') return 'medium';

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = detectIsMobile();

  if (
    reduced ||
    nav.connection?.saveData ||
    (nav.deviceMemory && nav.deviceMemory <= 4) ||
    navigator.hardwareConcurrency <= 4
  ) {
    return 'low';
  }

  if (mobile || navigator.hardwareConcurrency <= 8) return 'medium';
  return 'high';
}

export function usePerformanceQuality() {
  const [quality, setQuality] = useState<RenderQuality>('medium');
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarseQuery = window.matchMedia('(pointer: coarse)');
    const syncMotion = () => setReducedMotion(query.matches);
    const syncMobile = () => setIsMobile(detectIsMobile());
    const syncInitialState = window.requestAnimationFrame(() => {
      syncMotion();
      syncMobile();
      setQuality(detectInitialQuality());
      setReady(true);
    });
    query.addEventListener('change', syncMotion);
    coarseQuery.addEventListener('change', syncMobile);
    window.addEventListener('resize', syncMobile, { passive: true });
    return () => {
      window.cancelAnimationFrame(syncInitialState);
      query.removeEventListener('change', syncMotion);
      coarseQuery.removeEventListener('change', syncMobile);
      window.removeEventListener('resize', syncMobile);
    };
  }, []);

  useEffect(() => {
    if (quality === 'low' || reducedMotion) return;

    let raf = 0;
    let frames = 0;
    let started = performance.now();

    const sample = (now: number) => {
      if (!document.hidden) frames += 1;
      if (now - started > 3600) {
        const fps = (frames * 1000) / (now - started);
        if (fps < 43) {
          setQuality((current) => (current === 'high' ? 'medium' : 'low'));
        }
        frames = 0;
        started = now;
      }
      raf = requestAnimationFrame(sample);
    };

    raf = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(raf);
  }, [quality, reducedMotion]);

  return { quality, isMobile, reducedMotion, ready };
}
