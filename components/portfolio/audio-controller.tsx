'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import { inkSoundscape, type SoundScene } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';

const SCENE_LABELS: Record<SoundScene, { glyph: string; title: string }> = {
  profile: { glyph: '仙山聲', title: 'Hồ Đêm · Cổ Cầm & Tiêu' },
  journey: { glyph: '雲海聲', title: 'Vân Hải · Cổ Cầm & Tiêu' },
  skills: { glyph: '竹林聲', title: 'Trúc Lâm · Cổ Cầm & Tiêu' },
  projects: { glyph: '滄海聲', title: 'Hải Ngạn · Cổ Cầm & Tiêu' },
};

export function AudioController({
  scene,
}: {
  scene: SoundScene;
}) {
  const barsRef = useRef<HTMLSpanElement>(null);
  const [muted, setMuted] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  const isPlaying = hasStarted && !muted;

  useEffect(() => {
    inkSoundscape.setScene(scene);
  }, [scene]);

  useEffect(() => {
    return () => {
      inkSoundscape.disable();
    };
  }, []);

  // Pre-build the zero-byte Web Audio graph immediately on mount:
  // 1) If browser permits immediate autoplay, sound starts right away on page load.
  // 2) Otherwise, the graph is already pre-warmed so the very first click/tap/keypress
  //    (even during loading/intro) unlocks sound in <1ms with zero delay.
  useEffect(() => {
    if (!siteConfig.audio.enabled || hasStarted || muted) {
      return;
    }

    const immediateFrame = requestAnimationFrame(() => {
      if (inkSoundscape.warmUp()) {
        setHasStarted(true);
      }
    });

    const begin = (event: Event) => {
      // Let direct clicks on the audio button or 'M' shortcut be handled exclusively by toggle().
      if (event.target instanceof Element && event.target.closest('.audio-control')) {
        return;
      }
      if (event instanceof KeyboardEvent && event.key.toLowerCase() === 'm') {
        return;
      }
      void inkSoundscape.enable().then((started) => {
        if (started) setHasStarted(true);
      });
    };

    window.addEventListener('pointerdown', begin, { passive: true });
    window.addEventListener('touchstart', begin, { passive: true });
    window.addEventListener('keydown', begin);
    return () => {
      cancelAnimationFrame(immediateFrame);
      window.removeEventListener('pointerdown', begin);
      window.removeEventListener('touchstart', begin);
      window.removeEventListener('keydown', begin);
    };
  }, [hasStarted, muted]);

  // Drive the 4 miniature equalizer bars with real live frequency data from the soundscape.
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;

    const tick = () => {
      const container = barsRef.current;
      if (container && !document.hidden) {
        const { bars } = sampleAudioEnergy();
        const children = container.children;
        for (let i = 0; i < children.length && i < bars.length; i += 1) {
          const bar = children[i] as HTMLElement;
          const level = Math.min(1, Math.max(0.22, 0.24 + bars[i] * 2.1));
          bar.style.transform = `scaleY(${level.toFixed(3)})`;
        }
      }
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isPlaying]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      inkSoundscape.disable();
      setMuted(true);
    } else {
      void inkSoundscape.enable().then((started) => {
        if (started) {
          setMuted(false);
          setHasStarted(true);
        }
      });
    }
  }, [isPlaying]);

  // Keyboard shortcut: press M anywhere outside form inputs to toggle soundscape.
  useEffect(() => {
    if (!siteConfig.audio.enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'm') return;
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      event.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  if (!siteConfig.audio.enabled) return null;

  const sceneLabel = SCENE_LABELS[scene];

  return (
    <div className={`audio-cluster ${isPlaying ? 'is-playing' : ''}`}>
      <button
        className={`audio-control ${isPlaying ? 'is-playing' : ''}`}
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'Mute soundscape (M)' : 'Enable soundscape (M)'}
        title={isPlaying ? 'Mute soundscape (M)' : 'Enable soundscape (M)'}
      >
        <span className="audio-ripple" aria-hidden="true" />
        {isPlaying ? (
          <span ref={barsRef} className="audio-bars" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        ) : muted ? (
          <VolumeX aria-hidden="true" />
        ) : (
          <Volume2 aria-hidden="true" />
        )}
        <span className="audio-label">{isPlaying ? 'ON' : 'OFF'}</span>
      </button>
      <span className="audio-track-pill" aria-hidden="true">
        <em>{sceneLabel.glyph}</em>
        <b>{sceneLabel.title}</b>
        <kbd>M</kbd>
      </span>
    </div>
  );
}
