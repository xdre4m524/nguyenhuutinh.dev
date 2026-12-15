'use client';

import { useEffect, useRef } from 'react';

import { EnsoBrushRing, EnsoInkCore } from './enso-view-cursor';

type CursorMode = 'default' | 'interactive' | 'view';

export function InkCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!isFinePointer || reduceMotion) return;

    const ring = ringRef.current;
    const core = coreRef.current;
    const pulse = pulseRef.current;
    if (!ring || !core || !pulse) return;

    document.documentElement.dataset.inkViewCursor = 'active';

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let currentX = targetX;
    let currentY = targetY;
    let currentMode: CursorMode = 'default';
    let visible = false;
    let raf = 0;
    let modeSyncRaf = 0;

    const applyMode = (mode: CursorMode) => {
      if (mode === currentMode) return;
      currentMode = mode;
      ring.dataset.mode = mode;
      core.dataset.mode = mode;
    };

    const syncMode = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        applyMode('default');
        return;
      }
      if (target.closest('.project-card, [data-cursor="view"]')) {
        applyMode('view');
      } else if (target.closest('a, button, [role="button"]')) {
        applyMode('interactive');
      } else {
        applyMode('default');
      }
    };

    const schedulePointSync = () => {
      if (!visible) return;
      cancelAnimationFrame(modeSyncRaf);
      modeSyncRaf = requestAnimationFrame(() => {
        syncMode(document.elementFromPoint(targetX, targetY));
      });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        currentX = targetX;
        currentY = targetY;
        visible = true;
        ring.dataset.visible = 'true';
        core.dataset.visible = 'true';
      }
      syncMode(event.target);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      ring.dataset.pressed = 'true';
      core.dataset.pressed = 'true';
      pulse.dataset.mode = currentMode;
      pulse.style.left = `${event.clientX}px`;
      pulse.style.top = `${event.clientY}px`;
      pulse.classList.remove('is-rippling');
      // Force reflow so rapid consecutive clicks always retrigger the ripple.
      void pulse.offsetWidth;
      pulse.classList.add('is-rippling');
    };

    const onPointerUp = () => {
      ring.dataset.pressed = 'false';
      core.dataset.pressed = 'false';
      schedulePointSync();
    };

    const onPointerLeave = () => {
      visible = false;
      ring.dataset.visible = 'false';
      core.dataset.visible = 'false';
    };

    const tick = () => {
      if (visible && !document.hidden) {
        const ease = currentMode === 'view' ? 0.145 : 0.16;
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;
        ring.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
        core.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
      }
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('click', schedulePointSync, { passive: true });
    window.addEventListener('wheel', schedulePointSync, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, {
      passive: true,
    });
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(modeSyncRaf);
      delete document.documentElement.dataset.inkViewCursor;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('click', schedulePointSync);
      window.removeEventListener('wheel', schedulePointSync);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <>
      <div
        ref={ringRef}
        className="ink-cursor-ring"
        data-visible="false"
        data-mode="default"
        data-pressed="false"
        aria-hidden="true"
      >
        <EnsoBrushRing />
      </div>
      <div
        ref={coreRef}
        className="ink-cursor-core"
        data-visible="false"
        data-mode="default"
        data-pressed="false"
        aria-hidden="true"
      >
        <span className="ink-cursor-dot" />
        <EnsoInkCore />
      </div>
      <div
        ref={pulseRef}
        className="ink-click-ripple"
        data-mode="default"
        aria-hidden="true"
      />
    </>
  );
}
