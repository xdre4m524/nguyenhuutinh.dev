'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';

import { siteConfig } from '@/lib/site-config';
import type { RenderQuality } from '@/hooks/use-performance-quality';

type IntroOptions = {
  reducedMotion: boolean;
  onComplete?: () => void;
};

type TransitionOptions = {
  direction: 1 | -1;
  reducedMotion: boolean;
  onCovered: () => void;
  onComplete: () => void;
};

type CloudCommand =
  | ({ kind: 'intro' } & IntroOptions)
  | ({ kind: 'transition' } & TransitionOptions);

export type ThreeInkCloudHandle = {
  playIntro: (options: IntroOptions) => void;
  playTransition: (options: TransitionOptions) => void;
  finish: () => void;
};

export const INK_CLOUD_DURATION_SCALE = 0.6;

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Volumetric domain-warped ink-smoke curtain shader:
// - Mode 0 (intro): radial organic ink-wash aperture parting from the center
//   with turbulent curling smoke filaments & moonlit volumetric rim lighting.
// - Mode 1 (transition): directional sweeping ink-smoke wave with randomized
//   turbulence seed per transition, seamless 100% cover peak, and misty unfurl.
const INK_TRANSITION_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uProgress;   // 0..1
  uniform float uTime;
  uniform float uMode;       // 0 = intro parting, 1 = directional transition
  uniform float uDirection;  // +1 = scrolling down (smoke rises), -1 = scrolling up (smoke descends)
  uniform float uSeed;
  uniform float uDetail;     // 0 = low (3 octaves), 1 = med/high (4-5 octaves)

  const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

  vec2 hash(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(dot(hash(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)), dot(hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
      mix(dot(hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = ROT * p * 2.04 + vec2(11.3, -6.7);
      a *= 0.5;
    }
    return v * 0.5 + 0.5;
  }

  float fbmFine(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = ROT * p * 2.12 + vec2(-7.1, 9.3);
      a *= 0.48;
    }
    return v * 0.5 + 0.5;
  }

  // Fast 2-stage curling smoke field for mobile/low GPUs (~9 noise calls vs 69).
  float smokeFieldFast(vec2 p, float t, out vec2 warpOut) {
    vec2 q = vec2(
      fbmFine(p + vec2(uSeed * 0.37, t * 0.14)),
      fbmFine(p + vec2(5.2 - uSeed * 0.29, 1.3 - t * 0.11))
    );
    warpOut = q;
    return fbmFine(p + 2.25 * q + vec2(t * 0.16, -t * 0.18));
  }

  // Triple domain-warped fluid field for desktop medium/high GPUs.
  float smokeField(vec2 p, float t, out vec2 warpOut) {
    vec2 q = vec2(
      fbm(p + vec2(uSeed * 0.37, t * 0.14)),
      fbm(p + vec2(5.2 - uSeed * 0.29, 1.3 - t * 0.11))
    );
    vec2 r = vec2(
      fbm(p + 2.35 * q + vec2(1.7, 9.2) + vec2(t * 0.18, -t * 0.22)),
      fbm(p + 2.35 * q + vec2(8.3, 2.8) + vec2(-t * 0.15, t * 0.16))
    );
    warpOut = r;
    float base = fbm(p + 2.15 * r);
    float wisps = fbmFine(p * 2.6 + r * 3.1 - vec2(0.0, t * 0.28));
    return mix(base, wisps, 0.28);
  }

  float easeInOutCubic(float x) {
    return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) * 0.5;
  }

  float easeOutQuart(float x) {
    return 1.0 - pow(1.0 - clamp(x, 0.0, 1.0), 4.0);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centered = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    // Subtle organic flow direction matching intro parting or scroll direction.
    vec2 flow = uMode < 0.5
      ? normalize(centered + vec2(1e-4)) * (uProgress * 0.52)
      : vec2(sin(uSeed) * 0.18, -uDirection * 0.72) * uProgress;

    vec2 p = centered * 2.25 - flow + vec2(uSeed * 0.13, -uSeed * 0.19);
    vec2 warp = vec2(0.0);
    float f = 0.0;
    vec3 normal = vec3(0.0, 0.0, 1.0);

    if (uDetail > 0.5) {
      f = smokeField(p, uTime, warp);
      // Finite-difference slope for 3D volumetric moonlit shading on smoke crests.
      float eps = 0.032;
      vec2 dummyWarp = vec2(0.0);
      float fR = smokeField(p + vec2(eps, 0.0), uTime, dummyWarp);
      float fU = smokeField(p + vec2(0.0, eps), uTime, dummyWarp);
      normal = normalize(vec3((f - fR) * 7.5, (f - fU) * 7.5, 0.55));
    } else {
      f = smokeFieldFast(p, uTime, warp);
      // Derive volumetric crest shading directly from warp curl (zero extra FBM passes).
      normal = normalize(vec3((warp.x - f) * 4.8, (warp.y - f) * 4.8, 0.58));
    }

    float moonlight = clamp(dot(normal, normalize(vec3(-0.38, 0.74, 0.56))), 0.0, 1.0);
    float rimLight = pow(moonlight, 1.85);

    float mask = 0.0;
    float edgeBand = 0.0;

    if (uMode < 0.5) {
      // MODE 0 — INTRO: radial organic ink-smoke parting outward from the Dragon/Avatar center.
      float prog = easeInOutCubic(uProgress);
      float dist = length(centered * vec2(0.86, 1.05));
      float organicDist = dist + (f - 0.5) * 0.62 + (warp.x - 0.5) * 0.24;

      // Sweep aperture radius smoothly past the farthest screen corner.
      float maxRadius = length(vec2(aspect * 0.5, 0.5)) + 0.55;
      float clearRadius = mix(-0.32, maxRadius, prog);

      // Core dark ink veil + lingering wispy smoke frontier.
      float coreMask = smoothstep(clearRadius - 0.16, clearRadius + 0.26, organicDist);
      float wispMask = smoothstep(clearRadius - 0.42, clearRadius + 0.06, organicDist) * (0.45 + 0.55 * f);
      float globalFade = 1.0 - smoothstep(0.76, 1.0, uProgress);

      mask = max(coreMask, wispMask * 0.68) * globalFade;
      edgeBand = exp(-pow((organicDist - clearRadius) / 0.19, 2.0)) * globalFade;
    } else {
      // MODE 1 — SCENE TRANSITION: sweeping directional volumetric ink wave.
      // Enter (0..0.46): ink wave sweeps across screen in scroll direction -> 100% opaque cover.
      // Hold  (0.46..0.54): alive swirling smoke veil while scene swaps invisibly underneath.
      // Exit  (0.54..1.0): ink wave continues sweeping onward & dissolves into curling wisps.
      float tilt = (uv.x - 0.5) * 0.22 * sin(uSeed * 2.1);
      float axis = uDirection > 0.0 ? (uv.y + tilt) : (1.0 - uv.y - tilt);
      float organicAxis = axis + (f - 0.5) * 0.48 + (warp.y - 0.5) * 0.22;

      float enterT = easeOutQuart(clamp(uProgress / 0.46, 0.0, 1.0));
      float exitT = easeInOutCubic(clamp((uProgress - 0.52) / 0.48, 0.0, 1.0));

      float enterFront = mix(-0.42, 1.48, enterT);
      float exitTail = mix(-0.48, 1.52, exitT);

      float coveredIn = 1.0 - smoothstep(enterFront - 0.34, enterFront + 0.16, organicAxis);
      float clearedOut = 1.0 - smoothstep(exitTail - 0.22, exitTail + 0.36, organicAxis);

      float veil = clamp(coveredIn - clearedOut, 0.0, 1.0);

      // Ensure seamless 100% solid cover right at the midpoint (uProgress ~ 0.48..0.52).
      float peakSolid = smoothstep(0.36, 0.46, uProgress) * (1.0 - smoothstep(0.54, 0.64, uProgress));
      mask = clamp(max(veil, peakSolid), 0.0, 1.0);

      // Luminous curling frontier on both entering & exiting wave fronts.
      float enterEdge = exp(-pow((organicAxis - enterFront) / 0.18, 2.0)) * (1.0 - smoothstep(0.42, 0.56, uProgress));
      float exitEdge = exp(-pow((organicAxis - exitTail) / 0.20, 2.0)) * smoothstep(0.48, 0.62, uProgress);
      edgeBand = clamp(enterEdge + exitEdge, 0.0, 1.0);
    }

    // Sculpt rich ink-wash volumetric color layers:
    // Deep sumi obsidian core -> charcoal mist -> moonlit ivory billowing crests.
    vec3 sumiBlack = vec3(0.018, 0.018, 0.017);
    vec3 inkMid = vec3(0.11, 0.108, 0.102);
    vec3 mistSilver = vec3(0.46, 0.45, 0.425);
    vec3 moonCrest = vec3(0.88, 0.86, 0.81);

    float swirlHighlight = smoothstep(0.32, 0.82, f) * (0.45 + 0.55 * warp.x);
    vec3 col = mix(sumiBlack, inkMid, swirlHighlight * 0.85);
    col = mix(col, mistSilver, smoothstep(0.48, 0.90, f) * (0.32 + edgeBand * 0.55));
    col = mix(col, moonCrest, rimLight * (0.14 + edgeBand * 0.52) * smoothstep(0.28, 0.78, f));

    // Whisper of warm seal glow along the innermost intro parting rim.
    if (uMode < 0.5) {
      col += vec3(0.42, 0.17, 0.13) * edgeBand * rimLight * 0.14;
    }

    // Clean fade-out floor so zero faint rectangle persists at transition end.
    float alpha = clamp(mask * (0.86 + 0.14 * f), 0.0, 1.0);
    if (uMode > 0.5) {
      float peakSolid = smoothstep(0.42, 0.48, uProgress) * (1.0 - smoothstep(0.52, 0.58, uProgress));
      alpha = max(alpha, peakSolid);
    }
    alpha *= smoothstep(1.0, 0.96, uProgress);

    gl_FragColor = vec4(col, alpha);
  }
`;

const isMobileViewport = () =>
  window.matchMedia('(pointer: coarse)').matches ||
  Math.min(window.innerWidth, window.innerHeight) < 760;

const pixelRatioFor = (quality: RenderQuality, mobile: boolean) => {
  if (mobile) return quality === 'low' ? 0.58 : 0.68;
  return quality === 'high' ? 1.35 : quality === 'medium' ? 1.05 : 0.8;
};

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export const ThreeInkCloud = forwardRef<
  ThreeInkCloudHandle,
  {
    quality: RenderQuality;
    onReady?: () => void;
  }
>(function ThreeInkCloud({ quality, onReady }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const renderQualityRef = useRef(quality);
  const runRef = useRef<(command: CloudCommand) => void>(() => undefined);
  const finishRef = useRef<() => void>(() => undefined);
  const pendingRef = useRef<CloudCommand | null>(null);
  const fallbackTimersRef = useRef<number[]>([]);

  const clearFallbackTimers = useCallback(() => {
    for (const timer of fallbackTimersRef.current) window.clearTimeout(timer);
    fallbackTimersRef.current = [];
  }, []);

  const queueFallback = useCallback((callback: () => void, delay: number) => {
    fallbackTimersRef.current.push(window.setTimeout(callback, delay));
  }, []);

  useEffect(() => {
    renderQualityRef.current = quality;
  }, [quality]);

  useImperativeHandle(
    ref,
    () => ({
      playIntro: (options) => {
        const command: CloudCommand = { kind: 'intro', ...options };
        pendingRef.current = command;
        runRef.current(command);
      },
      playTransition: (options) => {
        const command: CloudCommand = { kind: 'transition', ...options };
        pendingRef.current = command;
        runRef.current(command);
      },
      finish: () => finishRef.current(),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialQuality = renderQualityRef.current;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      renderer = null;
    }

    const hideMark = () => {
      const mark = markRef.current;
      if (!mark) return;
      mark.style.visibility = 'hidden';
      mark.style.opacity = '0';
    };

    const updateMark = (
      progress: number,
      elapsedSec: number,
      direction: 1 | -1,
      seed: number,
      reducedMotion: boolean,
    ) => {
      const mark = markRef.current;
      if (!mark) return;
      const env =
        smoothstep(0.1, 0.36, progress) *
        (1 - smoothstep(0.62, 0.92, progress));
      if (env <= 0.004) {
        mark.style.visibility = 'hidden';
        mark.style.opacity = '0';
        return;
      }

      const flicker = reducedMotion
        ? 0.85
        : 0.56 +
          0.26 * Math.sin(elapsedSec * 16 + seed) +
          0.18 * Math.sin(elapsedSec * 29 + seed * 1.7);
      const opacity = env * (0.24 + 0.3 * Math.max(0, flicker));
      const blur = reducedMotion
        ? (1 - env) * 4
        : (1 - env) * 9 + (1 - Math.max(0, flicker)) * 3.2;
      const scale = 0.94 + progress * 0.1;
      const swayX = reducedMotion
        ? 0
        : Math.sin(elapsedSec * 3.8 + seed) * 7.5 +
          Math.cos(elapsedSec * 2.1 + seed * 0.7) * 3;
      const swayY = reducedMotion
        ? 0
        : Math.cos(elapsedSec * 3.1 + seed * 1.3) * 4.5;
      const swayRot = reducedMotion
        ? 0
        : Math.sin(elapsedSec * 2.7 + seed * 0.9) * 1.8;
      const driftY = reducedMotion
        ? 0
        : -direction * (progress - 0.5) * 18 + swayY;

      const mobile = isMobileViewport();
      mark.style.visibility = 'visible';
      mark.style.opacity = opacity.toFixed(3);
      mark.style.filter = mobile ? 'none' : `blur(${blur.toFixed(2)}px)`;
      mark.style.transform = `translate3d(${swayX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) rotate(${swayRot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    };

    if (!renderer) {
      canvas.classList.add('is-fallback');
      const runFallback = (command: CloudCommand) => {
        clearFallbackTimers();
        pendingRef.current = null;
        canvas.style.visibility = 'visible';
        if (command.kind === 'transition') {
          const mark = markRef.current;
          if (mark) {
            mark.style.visibility = 'visible';
            mark.style.opacity = '0.42';
            mark.style.filter = 'blur(1px)';
            mark.style.transform = 'none';
          }
        } else {
          hideMark();
        }
        const coverDelay = command.reducedMotion ? 290 : 680;
        const finishDelay =
          command.kind === 'intro'
            ? command.reducedMotion
              ? 650
              : 1650
            : command.reducedMotion
              ? 620
              : 1460;
        if (command.kind === 'transition') {
          queueFallback(command.onCovered, coverDelay);
        }
        queueFallback(() => {
          canvas.style.visibility = 'hidden';
          hideMark();
          command.onComplete?.();
        }, finishDelay);
      };
      runRef.current = runFallback;
      finishRef.current = () => {
        clearFallbackTimers();
        canvas.style.visibility = 'hidden';
        hideMark();
        pendingRef.current = null;
      };
      onReady?.();
      const pending = pendingRef.current;
      if (pending) runFallback(pending);
      return () => clearFallbackTimers();
    }

    const activeRenderer = renderer;
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);

    const material = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: INK_TRANSITION_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uResolution: { value: new THREE.Vector2(1, 1) },
        uProgress: { value: 1 },
        uTime: { value: 0 },
        uMode: { value: 0 },
        uDirection: { value: 1 },
        uSeed: { value: 1.7 },
        uDetail: { value: initialQuality === 'low' ? 0 : 1 },
      },
    });

    const quad = new THREE.Mesh(geometry, material);
    scene.add(quad);

    let appliedQuality = initialQuality;
    const resize = () => {
      const width = Math.max(window.innerWidth, 1);
      const height = Math.max(window.innerHeight, 1);
      const q = renderQualityRef.current;
      const mobile = isMobileViewport();
      appliedQuality = q;
      activeRenderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, pixelRatioFor(q, mobile)),
      );
      activeRenderer.setSize(width, height, false);
      material.uniforms.uResolution.value.set(width, height);
      material.uniforms.uDetail.value = mobile || q === 'low' ? 0 : 1;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    activeRenderer.setClearColor(0x000000, 0);
    activeRenderer.render(scene, camera);
    onReady?.();

    let frame = 0;
    let activeToken = 0;

    const hide = () => {
      activeToken += 1;
      window.cancelAnimationFrame(frame);
      material.uniforms.uProgress.value = 1;
      activeRenderer.clear(true, false, false);
      canvas.style.visibility = 'hidden';
      hideMark();
      pendingRef.current = null;
    };

    finishRef.current = hide;
    runRef.current = (command) => {
      const token = ++activeToken;
      pendingRef.current = null;
      window.cancelAnimationFrame(frame);
      if (renderQualityRef.current !== appliedQuality) resize();

      canvas.style.visibility = 'visible';
      hideMark();
      const started = performance.now();
      const duration =
        command.kind === 'intro'
          ? command.reducedMotion
            ? 680
            : 1850
          : command.reducedMotion
            ? 620
            : 1460;

      const seed = Math.random() * 48 + 1.5;
      material.uniforms.uMode.value = command.kind === 'intro' ? 0 : 1;
      material.uniforms.uDirection.value =
        command.kind === 'transition' ? command.direction : 1;
      material.uniforms.uSeed.value = seed;

      let covered = false;

      const draw = (now: number) => {
        if (token !== activeToken) return;
        const elapsedSec = (now - started) * 0.001;
        const progress = Math.min((now - started) / duration, 1);

        material.uniforms.uProgress.value = progress;
        material.uniforms.uTime.value = elapsedSec;
        activeRenderer.render(scene, camera);

        if (command.kind === 'transition') {
          updateMark(
            progress,
            elapsedSec,
            command.direction,
            seed,
            command.reducedMotion,
          );
          if (!covered && progress >= 0.49) {
            covered = true;
            command.onCovered();
          }
        }

        if (progress < 1) {
          frame = window.requestAnimationFrame(draw);
        } else {
          activeRenderer.clear(true, false, false);
          canvas.style.visibility = 'hidden';
          hideMark();
          pendingRef.current = null;
          command.onComplete?.();
        }
      };

      frame = window.requestAnimationFrame(draw);
    };

    const pending = pendingRef.current;
    if (pending) runRef.current(pending);

    return () => {
      activeToken += 1;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      geometry.dispose();
      material.dispose();
      activeRenderer.dispose();
    };
  }, [clearFallbackTimers, onReady, queueFallback]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="three-ink-cloud"
        aria-hidden="true"
      />
      <div
        ref={markRef}
        className="cloud-transition-mark"
        aria-hidden="true"
      >
        <span>{siteConfig.profile.nickname}</span>
      </div>
    </>
  );
});
