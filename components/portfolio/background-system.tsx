'use client';
/* oxlint-disable next/no-img-element -- Full-bleed chapter backdrops are pre-compressed WebP media layers. */

import { useMemo } from 'react';

import type { SoundScene } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';

type BackgroundSystemProps = {
  activeScene: SoundScene;
};

const SCENE_BACKDROPS: ReadonlyArray<{
  id: SoundScene;
  src: string;
  width: number;
  height: number;
  eager?: boolean;
}> = [
  { id: 'profile', src: siteConfig.background.scenes.profile, width: 1672, height: 941, eager: true },
  { id: 'journey', src: siteConfig.background.scenes.journey, width: 1600, height: 900 },
  { id: 'skills', src: siteConfig.background.scenes.skills, width: 1600, height: 900 },
  { id: 'projects', src: siteConfig.background.scenes.projects, width: 1600, height: 900 },
];

export function BackgroundSystem({ activeScene }: BackgroundSystemProps) {
  const active = siteConfig.effects.active;
  const classes = useMemo(() => active.map((effect) => `fx-${effect}`).join(' '), [active]);
  const precipitation = active.find((effect) =>
    ['rain', 'heavyRain', 'snow', 'dust'].includes(effect),
  );
  const showGrain = active.some((effect) =>
    ['filmGrain', 'noise', 'oldFilm', 'vintage', 'vhs', 'crt'].includes(effect),
  );
  const showLines = active.some((effect) => ['scanlines', 'crt', 'vhs'].includes(effect));

  return (
    <div className={`background-system ${classes}`} aria-hidden="true">
      <div className="bg-parallax-stage">
        {SCENE_BACKDROPS.map((backdrop) => (
          <img
            key={backdrop.id}
            className={`background-fallback background-media bg-scene-layer bg-scene-${backdrop.id}${activeScene === backdrop.id ? ' is-active' : ''}`}
            src={backdrop.src}
            alt=""
            width={backdrop.width}
            height={backdrop.height}
            loading={backdrop.eager ? 'eager' : 'lazy'}
            decoding="async"
          />
        ))}
      </div>

      <span className="background-wash" />
      <span className="bg-moon-glow" />
      <span className="bg-light-shaft shaft-one" />
      <span className="bg-light-shaft shaft-two" />

      {/* Chapter 02 — Journey: drifting sea-of-clouds ribbons across the valley */}
      <span className={`bg-cloud-ribbon ribbon-one${activeScene === 'journey' ? ' is-active' : ''}`} />
      <span className={`bg-cloud-ribbon ribbon-two${activeScene === 'journey' ? ' is-active' : ''}`} />

      {/* Chapter 03 — Skills: gentle swaying nocturnal ink bamboo silhouettes */}
      <svg
        className={`bg-bamboo-sway bamboo-left${activeScene === 'skills' ? ' is-active' : ''}`}
        viewBox="0 0 260 640"
        fill="none"
        preserveAspectRatio="xMinYMax meet"
      >
        <path
          d="M52 640 C56 520, 62 410, 74 285 C81 205, 92 122, 108 26"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M96 640 C99 545, 104 452, 114 358 C122 282, 134 210, 152 128"
          stroke="currentColor"
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M67 368 Q112 346 154 328 M79 242 Q128 214 176 194 M94 128 Q144 102 192 86 M124 274 Q168 258 212 246"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.75"
        />
        <g fill="currentColor">
          <path d="M118 342 Q162 326 196 340 Q158 348 118 342 Z" />
          <path d="M138 332 Q178 302 214 304 Q179 326 138 332 Z" />
          <path d="M98 358 Q134 374 166 394 Q126 382 98 358 Z" />
          <path d="M132 216 Q182 186 226 188 Q182 212 132 216 Z" />
          <path d="M116 224 Q160 226 202 246 Q156 240 116 224 Z" />
          <path d="M88 238 Q50 218 18 228 Q56 238 88 238 Z" />
          <path d="M142 104 Q192 78 238 82 Q192 102 142 104 Z" />
          <path d="M126 116 Q172 118 212 138 Q166 132 126 116 Z" />
          <path d="M164 258 Q208 240 248 252 Q206 264 164 258 Z" />
        </g>
      </svg>
      <svg
        className={`bg-bamboo-sway bamboo-right${activeScene === 'skills' ? ' is-active' : ''}`}
        viewBox="0 0 260 640"
        fill="none"
        preserveAspectRatio="xMaxYMax meet"
      >
        <path
          d="M210 640 C205 524, 198 416, 186 296 C178 216, 166 134, 150 38"
          stroke="currentColor"
          strokeWidth="6.2"
          strokeLinecap="round"
        />
        <path
          d="M168 640 C164 548, 158 456, 148 368 C139 294, 127 224, 108 144"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M192 376 Q148 354 104 338 M180 250 Q130 222 82 204 M164 136 Q114 112 66 96 M136 286 Q92 270 48 260"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.75"
        />
        <g fill="currentColor">
          <path d="M142 350 Q98 334 62 348 Q102 356 142 350 Z" />
          <path d="M122 340 Q82 310 46 312 Q81 334 122 340 Z" />
          <path d="M162 366 Q126 382 94 402 Q134 390 162 366 Z" />
          <path d="M128 224 Q78 194 34 196 Q78 220 128 224 Z" />
          <path d="M144 232 Q100 234 58 254 Q104 248 144 232 Z" />
          <path d="M172 246 Q210 226 242 236 Q204 246 172 246 Z" />
          <path d="M118 112 Q68 86 22 90 Q68 110 118 112 Z" />
          <path d="M134 124 Q88 126 48 146 Q94 140 134 124 Z" />
          <path d="M96 270 Q52 252 12 264 Q54 276 96 270 Z" />
        </g>
      </svg>

      {/* Chapter 04 — Projects: subtle moonlit shimmer drifting over the distant sea horizon */}
      <span className={`bg-horizon-shimmer${activeScene === 'projects' ? ' is-active' : ''}`} />

      <span className="mist mist-one" />
      <span className="mist mist-two" />
      <span className="mist mist-three" />
      <span className="ink-cloud ink-cloud-one" />
      <span className="ink-cloud ink-cloud-two" />
      {showGrain ? <span className="effect-grain" /> : null}
      {showLines ? <span className="effect-lines" /> : null}
      {precipitation ? <span className={`effect-weather effect-${precipitation}`} /> : null}
      <span className="effect-vignette" />
    </div>
  );
}
