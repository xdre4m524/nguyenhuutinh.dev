'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import { inkSoundscape } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';
import { usePerformanceQuality } from '@/hooks/use-performance-quality';
import { AudioController } from './audio-controller';
import { BackgroundSystem } from './background-system';
import { ConsoleEgg } from './console-egg';
import { InkCursor } from './ink-cursor';
import { InkEmbers } from './ink-embers';
import { InkFluid } from './ink-fluid';
import { InkWater } from './ink-water';
import { JourneySection } from './journey-section';
import { ProfileSection } from './profile-section';
import { ProjectsSection } from './projects-section';
import { SectionIndicator } from './section-indicator';
import { SkillsSection } from './skills-section';
import {
  INK_CLOUD_DURATION_SCALE,
  ThreeInkCloud,
  type ThreeInkCloudHandle,
} from './three-ink-cloud';

const sceneNames = ['profile', 'journey', 'skills', 'projects'] as const;
const criticalImagePaths = Array.from(new Set([
  siteConfig.background.fallbackImage,
  siteConfig.profile.dragonArtwork,
  ...(siteConfig.profile.avatar ? [siteConfig.profile.avatar] : []),
]));
const deferredImagePaths = Array.from(
  new Set([
    ...Object.values(siteConfig.background.scenes),
    ...siteConfig.projects.map((project) => project.thumbnail),
  ]),
).filter((src) => !criticalImagePaths.includes(src));
const resourceTaskCount = criticalImagePaths.length + 2;
const loadingTaskCount = resourceTaskCount + 1;
const resourceTimeoutMs = 45_000;

function withTimeout<T>(task: Promise<T>, label: string, controller: AbortController) {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timeout);
      controller.signal.removeEventListener('abort', handleAbort);
    };
    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Loading cancelled', 'AbortError'));
    };
    const timeout = window.setTimeout(
      () => {
        if (settled) return;
        settled = true;
        controller.abort();
        cleanup();
        reject(new Error(`${label} timed out`));
      },
      resourceTimeoutMs,
    );
    controller.signal.addEventListener('abort', handleAbort, { once: true });
    task.then(
      (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      },
    );
  });
}

function waitForPageLoad(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (document.readyState === 'complete') {
      resolve();
      return;
    }
    function cleanup() {
      window.removeEventListener('load', handleLoad);
      signal.removeEventListener('abort', handleAbort);
    }
    function handleLoad() {
      cleanup();
      resolve();
    }
    function handleAbort() {
      cleanup();
      reject(new DOMException('Loading cancelled', 'AbortError'));
    }
    window.addEventListener('load', handleLoad, { once: true });
    signal.addEventListener('abort', handleAbort, { once: true });
  });
}

function preloadImage(src: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    let settled = false;
    function cleanup() {
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener('abort', handleAbort);
    }
    function finish() {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    }
    function fail(error: Error) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    }
    function handleAbort() {
      fail(new DOMException('Loading cancelled', 'AbortError'));
      image.src = '';
    }
    image.onload = () => {
      if (!image.decode) {
        finish();
        return;
      }
      image.decode().then(finish).catch(() => {
        if (image.complete && image.naturalWidth > 0) finish();
        else fail(new Error(`Unable to decode ${src}`));
      });
    };
    image.onerror = () => fail(new Error(`Unable to load ${src}`));
    signal.addEventListener('abort', handleAbort, { once: true });
    image.src = src;
  });
}

function canScroll(element: Element, direction: number) {
  const node = element as HTMLElement;
  const overflowY = window.getComputedStyle(node).overflowY;
  if (overflowY !== 'auto' && overflowY !== 'scroll') return false;
  if (node.scrollHeight <= node.clientHeight + 4) return false;
  return direction > 0
    ? node.scrollTop + node.clientHeight < node.scrollHeight - 4
    : node.scrollTop > 4;
}

export function PortfolioExperience() {
  const rootRef = useRef<HTMLDivElement>(null);
  const cloudRef = useRef<ThreeInkCloudHandle>(null);
  const introTimeline = useRef<gsap.core.Timeline | null>(null);
  const [resourceProgress, setResourceProgress] = useState(0);
  const [resourcesReady, setResourcesReady] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [loadingError, setLoadingError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [introComplete, setIntroComplete] = useState(false);
  const [current, setCurrent] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const {
    quality,
    isMobile,
    reducedMotion,
    ready: performanceReady,
  } = usePerformanceQuality();
  const runnableReady = resourcesReady && cloudReady;
  const loadedCount = resourceProgress + (cloudReady ? 1 : 0);
  const loadingProgress = Math.min(loadedCount / loadingTaskCount, 1);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const { signal } = controller;

    const fontsLoaded = document.fonts.ready.then(() => undefined);
    const tasks: Promise<void>[] = [
      withTimeout(waitForPageLoad(signal), 'Page runtime', controller),
      withTimeout(fontsLoaded, 'Typography', controller),
      ...criticalImagePaths.map((src) => (
        withTimeout(preloadImage(src, signal), src, controller)
      )),
    ];

    const trackedTasks = tasks.map((task) => task.then(() => {
      if (!cancelled) setResourceProgress((count) => count + 1);
    }));

    void Promise.all(trackedTasks).then(() => {
      if (!cancelled) setResourcesReady(true);
    }).catch(() => {
      controller.abort();
      if (!cancelled) setLoadingError(true);
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [loadAttempt]);

  // Warm project artwork thumbnails silently in the background once the hero is ready.
  useEffect(() => {
    if (!resourcesReady || !deferredImagePaths.length) return;
    const controller = new AbortController();
    for (const src of deferredImagePaths) {
      void preloadImage(src, controller.signal).catch(() => undefined);
    }
    return () => controller.abort();
  }, [resourcesReady]);

  const handleCloudReady = useCallback(() => setCloudReady(true), []);
  const retryLoading = () => {
    setResourceProgress(0);
    setResourcesReady(false);
    setLoadingError(false);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const settleIntro = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    gsap.set(root.querySelector('.loading-screen'), { autoAlpha: 0, display: 'none' });
    gsap.set(root.querySelector('.intro-veil'), { autoAlpha: 0, display: 'none' });
    gsap.set(root.querySelector('.dragon-orbit'), { autoAlpha: 1, scale: 1 });
    gsap.set(root.querySelector('.profile-avatar'), { autoAlpha: 1, scale: 1 });
    gsap.set(root.querySelector('.avatar-ink-splash'), { autoAlpha: 0, scale: 1.3 });
    gsap.set(root.querySelectorAll('.profile-reveal'), {
      autoAlpha: 1,
      y: 0,
      filter: 'blur(0px)',
    });
    setIntroComplete(true);
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !runnableReady) return;

    const context = gsap.context(() => {
      const profileReveal = root.querySelectorAll('.profile-reveal');
      const timeline = gsap.timeline({
        defaults: { ease: 'power2.out' },
      });
      timeline.timeScale(1 / INK_CLOUD_DURATION_SCALE);
      introTimeline.current = timeline;
      const playCloudIntro = () => {
        const clouds = cloudRef.current;
        if (!clouds) {
          settleIntro();
          return;
        }
        clouds.playIntro({ reducedMotion, onComplete: settleIntro });
      };

      gsap.set('.dragon-orbit', { autoAlpha: 0, scale: 0.68, rotation: -12 });
      gsap.set('.profile-avatar', { autoAlpha: 0, scale: 0.62 });
      gsap.set('.avatar-ink-splash', { autoAlpha: 0, scale: 0 });
      gsap.set(profileReveal, { autoAlpha: 0, y: 16, filter: 'blur(10px)' });
      gsap.set('.intro-veil', { autoAlpha: 1, display: 'block' });

      if (reducedMotion) {
        timeline
          .to('.loading-screen', { autoAlpha: 0, duration: 0.18 })
          .set('.loading-screen', { display: 'none' })
          .call(playCloudIntro)
          .to('.intro-ink-bloom', { autoAlpha: 0.56, duration: 0.28 }, '<')
          .to('.dragon-orbit', { autoAlpha: 0.88, scale: 1, rotation: 0, duration: 0.46 }, 0.5)
          .to('.profile-avatar', { autoAlpha: 1, scale: 1, duration: 0.34 }, 0.56)
          .to(profileReveal, { autoAlpha: 1, y: 0, filter: 'blur(0px)', stagger: 0.04, duration: 0.3 }, 0.7)
          .to('.intro-veil', { autoAlpha: 0, duration: 0.42 }, 0.86);
        return;
      }

      timeline
        .to('.loading-screen', { autoAlpha: 0, duration: 0.5, ease: 'power1.inOut' })
        .set('.loading-screen', { display: 'none' })
        .call(playCloudIntro)
        .to('.intro-veil', { autoAlpha: 0, duration: 0.85, ease: 'power2.out' }, 0.65)
        .to('.avatar-ink-splash', { autoAlpha: 0.82, scale: 1.38, duration: 0.85 }, 1.15)
        .to('.dragon-orbit', { autoAlpha: 0.96, scale: 1, rotation: 0, duration: 1.1 }, 1.2)
        .to('.profile-avatar', { autoAlpha: 1, scale: 1, duration: 0.82, ease: 'back.out(1.2)' }, 1.3)
        .to('.avatar-ink-splash', { autoAlpha: 0, scale: 1.78, duration: 0.95 }, 1.65)
        .to(
          profileReveal,
          { autoAlpha: 1, y: 0, filter: 'blur(0px)', stagger: 0.12, duration: 0.68 },
          1.75,
        );
    }, root);

    return () => {
      introTimeline.current = null;
      context.revert();
    };
  }, [reducedMotion, runnableReady, settleIntro]);

  const skipIntro = () => {
    introTimeline.current?.kill();
    cloudRef.current?.finish();
    settleIntro();
  };

  const navigateTo = useCallback(
    (next: number) => {
      const root = rootRef.current;
      if (
        !root ||
        !introComplete ||
        transitioning ||
        next === current ||
        next < 0 ||
        next >= sceneNames.length
      ) return;

      const from = root.querySelector<HTMLElement>(`[data-scene="${sceneNames[current]}"]`);
      const target = root.querySelector<HTMLElement>(`[data-scene="${sceneNames[next]}"]`);
      if (!from || !target) return;

      const direction = next > current ? 1 : -1;
      const revealItems = target.querySelectorAll('.scene-reveal');
      setTransitioning(true);
      gsap.set(target, { display: 'flex', autoAlpha: 0, zIndex: 4 });
      gsap.set(revealItems, { autoAlpha: 0, y: direction * 18, filter: 'blur(8px)' });
      gsap.to(from, {
        yPercent: -direction * 3,
        scale: 0.985,
        filter: 'blur(7px)',
        duration: reducedMotion ? 0.28 : 0.72,
        ease: 'power2.in',
      });

      const complete = () => {
        setCurrent(next);
        setTransitioning(false);
        gsap.killTweensOf([from, target, ...Array.from(revealItems)]);
        gsap.set(from, { clearProps: 'all' });
        gsap.set(target, { clearProps: 'all' });
        gsap.set(revealItems, { clearProps: 'all' });
      };

      const revealTarget = () => {
        setCurrent(next);
        gsap.set(from, { autoAlpha: 0 });
        gsap.set(target, { autoAlpha: 1, yPercent: direction * 2.5, scale: 1.02 });
        gsap.to(target, {
          yPercent: 0,
          scale: 1,
          duration: reducedMotion ? 0.32 : 0.72,
          ease: 'power3.out',
        });
        gsap.to(revealItems, {
          autoAlpha: 1,
          y: 0,
          filter: 'blur(0px)',
          stagger: reducedMotion ? 0.025 : 0.055,
          duration: reducedMotion ? 0.26 : 0.52,
          ease: 'power2.out',
        });
      };

      const clouds = cloudRef.current;
      inkSoundscape.playTransition(direction);
      if (clouds) {
        clouds.playTransition({
          direction,
          reducedMotion,
          onCovered: revealTarget,
          onComplete: complete,
        });
      } else {
        revealTarget();
        window.setTimeout(
          complete,
          Math.round((reducedMotion ? 420 : 2250) * INK_CLOUD_DURATION_SCALE),
        );
      }
    },
    [current, introComplete, reducedMotion, transitioning],
  );

  useEffect(() => {
    let wheelAmount = 0;
    let wheelReset: ReturnType<typeof setTimeout> | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartScrollTop = 0;
    let touchTarget: Element | null = null;

    const modalOpen = () => Boolean(document.querySelector('.project-dialog[open]'));

    const onWheel = (event: WheelEvent) => {
      if (modalOpen()) return;
      const target = event.target instanceof Element
        ? event.target.closest('[data-native-scroll]')
        : null;
      if (target && canScroll(target, event.deltaY)) return;
      event.preventDefault();
      if (!introComplete || transitioning) return;
      wheelAmount += event.deltaY;
      if (wheelReset) clearTimeout(wheelReset);
      wheelReset = setTimeout(() => { wheelAmount = 0; }, 120);
      if (Math.abs(wheelAmount) >= 52) {
        navigateTo(current + (wheelAmount > 0 ? 1 : -1));
        wheelAmount = 0;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (modalOpen()) return;
      const element = event.target as HTMLElement | null;
      if (element?.matches('input, textarea, select, [contenteditable="true"]')) return;
      if (['ArrowDown', 'PageDown'].includes(event.key)) {
        event.preventDefault();
        navigateTo(current + 1);
      }
      if (['ArrowUp', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        navigateTo(current - 1);
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        const digit = Number(event.key);
        if (digit >= 1 && digit <= sceneNames.length) {
          event.preventDefault();
          navigateTo(digit - 1);
        }
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      touchStartX = touch?.clientX ?? 0;
      touchStartY = touch?.clientY ?? 0;
      touchTarget = event.target instanceof Element ? event.target : null;
      const scrollable = touchTarget?.closest('[data-native-scroll]') ?? null;
      touchStartScrollTop = scrollable ? scrollable.scrollTop : 0;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (modalOpen() || !introComplete || transitioning) return;
      const touch = event.changedTouches[0];
      const endX = touch?.clientX ?? touchStartX;
      const endY = touch?.clientY ?? touchStartY;
      const deltaX = touchStartX - endX;
      const deltaY = touchStartY - endY;
      if (Math.abs(deltaY) < 54 || Math.abs(deltaY) < Math.abs(deltaX) * 1.15) return;
      const scrollable = touchTarget?.closest('[data-native-scroll]') ?? null;
      if (scrollable) {
        const scrolledDuringTouch = Math.abs(scrollable.scrollTop - touchStartScrollTop) > 4;
        if (scrolledDuringTouch || canScroll(scrollable, deltaY)) return;
      }
      navigateTo(current + (deltaY > 0 ? 1 : -1));
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      if (wheelReset) clearTimeout(wheelReset);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [current, introComplete, navigateTo, transitioning]);

  useEffect(() => {
    document.documentElement.dataset.inkTransitioning = transitioning
      ? 'true'
      : 'false';
    return () => {
      delete document.documentElement.dataset.inkTransitioning;
    };
  }, [transitioning]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let raf = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let px = window.innerWidth * 0.5;
    let py = window.innerHeight * 0.5;
    let pointerDirty = false;
    let lastAudioWritten = -1;
    let hasAudioEnergy = false;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX / window.innerWidth - 0.5;
      targetY = event.clientY / window.innerHeight - 0.5;
      px = event.clientX;
      py = event.clientY;
      pointerDirty = true;
    };

    const tick = () => {
      if (!document.hidden) {
        if (pointerDirty) {
          currentX += (targetX - currentX) * 0.1;
          currentY += (targetY - currentY) * 0.1;
          root.style.setProperty('--pointer-x', currentX.toFixed(4));
          root.style.setProperty('--pointer-y', currentY.toFixed(4));
          root.style.setProperty('--pointer-px', `${px.toFixed(0)}px`);
          root.style.setProperty('--pointer-py', `${py.toFixed(0)}px`);
          if (
            Math.abs(targetX - currentX) < 0.0003 &&
            Math.abs(targetY - currentY) < 0.0003
          ) {
            pointerDirty = false;
          }
        }

        const audio = sampleAudioEnergy();
        if (audio.active || hasAudioEnergy) {
          const level = audio.active ? audio.bass * 0.72 + audio.mid * 0.28 : 0;
          if (Math.abs(level - lastAudioWritten) > 0.004) {
            root.style.setProperty('--audio-energy', level.toFixed(3));
            lastAudioWritten = level;
          }
          hasAudioEnergy = audio.active;
        }
      }
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      root.dataset.paused = document.hidden ? 'true' : 'false';
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={`portfolio-experience quality-${quality} ${isMobile ? 'is-mobile' : ''}`}
      data-quality={quality}
      data-mobile={isMobile ? 'true' : 'false'}
      data-active-scene={sceneNames[current]}
      data-paused="false"
    >
      <a className="skip-link" href="#main-content">Skip to portfolio</a>
      <BackgroundSystem activeScene={sceneNames[current]} />
      <ConsoleEgg />
      {performanceReady ? <InkWater quality={quality} /> : null}
      {performanceReady ? <InkEmbers quality={quality} /> : null}
      <InkFluid quality={quality} />
      <InkCursor />
      {performanceReady ? (
        <ThreeInkCloud ref={cloudRef} quality={quality} onReady={handleCloudReady} />
      ) : null}

      <header className="site-chrome" aria-label="Site identity">
        <div className="site-identity-cluster">
          <a className="site-signature" href="#main-content" onClick={(event) => { event.preventDefault(); navigateTo(0); }}>
            <span>墨</span>
            <div><b>xDre4m524</b><small>墨齋 · INK STUDY</small></div>
          </a>
          <AudioController scene={sceneNames[current]} />
        </div>
        <p>NGUYỄN HỮU TÍNH <i /> VIỆT NAM</p>
      </header>

      <main id="main-content" className="scene-stage">
        <ProfileSection
          current={current === 0}
          quality={quality}
          revealed={runnableReady}
        />
        <JourneySection current={current === 1} />
        <SkillsSection current={current === 2} />
        <ProjectsSection current={current === 3} />
      </main>

      <SectionIndicator
        current={current}
        disabled={!introComplete || transitioning}
        onNavigate={navigateTo}
      />
      <div className="intro-veil" aria-hidden="true">
        <span className="intro-ink-bloom bloom-one" />
        <span className="intro-ink-bloom bloom-two" />
        <span className="intro-ink-bloom bloom-three" />
      </div>
      <output className="loading-screen" aria-live="polite">
        <div className="loading-mark" aria-hidden="true">
          <span />
          <b>夢</b>
        </div>
        <p>xDre4m524</p>
        <div className="loading-progress" aria-hidden="true">
          <i style={{ transform: `scaleX(${loadingProgress})` }} />
        </div>
        <span>
          {loadingError
            ? 'A RESOURCE COULD NOT BE PREPARED'
            : `${loadedCount} / ${loadingTaskCount} · PREPARING EXPERIENCE`}
        </span>
        {loadingError ? (
          <button type="button" className="loading-retry" onClick={retryLoading}>
            Retry loading
          </button>
        ) : null}
      </output>

      {runnableReady && !introComplete ? (
        <button className="skip-intro" type="button" onClick={skipIntro}>Skip intro</button>
      ) : null}
    </div>
  );
}
