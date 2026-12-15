'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import { inkSoundscape } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';
import type { RenderQuality } from '@/hooks/use-performance-quality';

const MAX_RIPPLES = 8;

const WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Ink-wash living water surface occupying the lower ~42% of the viewport:
// - Inverted mountain reflection warped by multi-directional Gerstner/FBM ripples
// - Perspective-compressed horizontal water waves (finer near horizon, broader foreground)
// - Expanding concentric ripples from ambient raindrops, pointer wake & clicks
// - Moonlit silver-ivory glints dancing across wave crests, softly reactive to music
const WATER_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uReflection;
  uniform float uHasTexture;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uAudio;
  uniform vec2 uPointer;
  uniform float uFast;
  // Each ripple: xy = water UV position (0..1), z = birth time, w = strength
  uniform vec4 uRipples[8];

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

  float fbm2(vec2 p) {
    float v = 0.56 * noise(p);
    p = p * 2.06 + vec2(13.1, -7.4);
    v += 0.28 * noise(p);
    return v;
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec2(13.1, -7.4);
      a *= 0.5;
    }
    return v;
  }

  // Height of natural calm lake ripples (perspective-foreshortened toward top horizon).
  float waterHeight(vec2 uv, float depth, float t) {
    float persp = mix(2.8, 1.0, depth);
    vec2 p1 = vec2(uv.x * 5.8 * persp + t * 0.12, uv.y * 16.0 * persp - t * 0.24);
    vec2 p2 = vec2(uv.x * 11.5 * persp - t * 0.18, uv.y * 30.0 * persp + t * 0.16);

    float swell =
      sin(uv.x * 13.0 + uv.y * 26.0 * persp - t * 0.95) * 0.30 +
      sin(uv.x * 22.0 - uv.y * 40.0 * persp + t * 0.72) * 0.18;
    float detail = fbm(p1) * 0.65 + fbm(p2) * 0.32;

    return (swell * 0.42 + detail * 0.58) * (1.0 + uAudio * 0.35);
  }

  // Lightweight analytical + 2-octave slope for mobile GPUs (~4 noise calls vs 28).
  vec2 fastWaterSlope(vec2 uv, float depth, float t) {
    float persp = mix(2.6, 1.0, depth);
    float ph1 = uv.x * 13.0 + uv.y * 26.0 * persp - t * 0.95;
    float ph2 = uv.x * 22.0 - uv.y * 40.0 * persp + t * 0.72;
    float c1 = cos(ph1) * 0.30;
    float c2 = cos(ph2) * 0.18;
    vec2 swellSlope = vec2(c1 * 13.0 + c2 * 22.0, (c1 * 26.0 - c2 * 40.0) * persp) * 0.42;

    vec2 p1 = vec2(uv.x * 5.8 * persp + t * 0.12, uv.y * 16.0 * persp - t * 0.24);
    float n0 = fbm2(p1);
    float n1 = fbm2(p1 + vec2(0.08, 0.11));
    vec2 noiseSlope = vec2(n1 - n0, (n0 - 0.12) * 0.65) * 26.0;
    return (swellSlope + noiseSlope) * (1.0 + uAudio * 0.35);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // depth = 0 at top misty shoreline, 1 at bottom foreground edge.
    float depth = clamp(1.0 - uv.y, 0.0, 1.0);

    // Long, silky shoreline mist feather so dark ink water melts invisibly into the mountains.
    float horizonMask = smoothstep(1.0, 0.54, uv.y);
    if (horizonMask <= 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Compute slope of calm ambient ripples (analytical fast path on mobile/low).
    vec2 slope = vec2(0.0);
    if (uFast > 0.5) {
      slope = fastWaterSlope(uv, depth, uTime);
    } else {
      float eps = 0.0055;
      float hC = waterHeight(uv, depth, uTime);
      float hR = waterHeight(uv + vec2(eps, 0.0), depth, uTime);
      float hU = waterHeight(uv + vec2(0.0, eps), depth, uTime);
      slope = vec2(hR - hC, hU - hC) / eps;
    }

    // Accumulate concentric expanding ripples (raindrops, clicks, cursor wake).
    vec2 rippleSlope = vec2(0.0);
    float rippleRingLight = 0.0;

    for (int i = 0; i < 8; i++) {
      vec4 rip = uRipples[i];
      if (rip.w > 0.001) {
        float age = uTime - rip.z;
        if (age >= 0.0 && age < 4.4) {
          float ripDepth = clamp(1.0 - rip.y, 0.0, 1.0);
          float ellipY = mix(3.1, 1.85, ripDepth);
          vec2 d = vec2((uv.x - rip.x) * aspect, (uv.y - rip.y) * ellipY);
          float dist = length(d);

          float radius = age * (0.21 + ripDepth * 0.12);
          float bandWidth = 0.036 + age * 0.024;
          float envelope = exp(-pow((dist - radius) / bandWidth, 2.0));
          float fade = (1.0 - smoothstep(0.0, 4.4, age)) * smoothstep(0.0, 0.14, age);
          float wave = sin((dist - radius) * 48.0 - age * 4.2);

          float amp = envelope * fade * rip.w;
          vec2 dir = d / max(dist, 1e-4);
          rippleSlope += dir * wave * amp * 1.45;
          rippleRingLight += max(0.0, wave) * amp * 0.58;
        }
      }
    }

    vec2 totalSlope = slope * 0.011 + rippleSlope * 0.032;
    vec3 normal = normalize(vec3(-totalSlope.x * 13.0, 1.0, -totalSlope.y * 13.0));

    // Subtle dark-ink inverted mountain reflection.
    vec2 reflUv = vec2(
      clamp(uv.x + totalSlope.x * (0.45 + depth * 0.55) + uPointer.x * 0.015, 0.01, 0.99),
      clamp(0.30 + uv.y * 0.56 + totalSlope.y * (0.7 + depth * 0.5), 0.01, 0.99)
    );
    vec3 reflCol = vec3(0.03, 0.03, 0.028);
    if (uHasTexture > 0.5) {
      vec3 tex = texture2D(uReflection, reflUv).rgb;
      float lum = dot(tex, vec3(0.299, 0.587, 0.114));
      lum = clamp((lum - 0.5) * 1.12 + 0.5, 0.0, 1.0);
      reflCol = vec3(lum * 0.13) * vec3(0.95, 0.93, 0.89);
    }

    // Softly quiet highlights behind the central copy/social zone so text stays effortless to read.
    float centerZoneX = exp(-pow((uv.x - 0.5) / 0.24, 2.0));
    float centerZoneY = smoothstep(0.08, 0.42, uv.y) * smoothstep(0.96, 0.62, uv.y);
    float centerQuiet = 1.0 - centerZoneX * centerZoneY * 0.48;

    // Restrained moonlight shimmer gliding across obsidian ink water.
    float moonCenterX = 0.52 + sin(uTime * 0.08) * 0.07 - uPointer.x * 0.10;
    float moonColumn = exp(-pow((uv.x - moonCenterX) / (0.28 + depth * 0.22), 2.0));
    vec3 lightDir = normalize(vec3((moonCenterX - uv.x) * 1.4, 0.36, 0.9));
    vec3 viewDir = normalize(vec3(0.0, 0.42 + depth * 0.24, 0.9));
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 30.0);
    float softSpec = pow(max(dot(normal, halfVec), 0.0), 9.0);

    // Deep obsidian ink lake matching #050505 background seamlessly.
    vec3 waterBase = mix(vec3(0.014, 0.015, 0.015), vec3(0.028, 0.028, 0.026), 1.0 - depth);
    vec3 col = mix(waterBase, reflCol, 0.52 * (1.0 - depth * 0.45));

    float glintBoost = (0.42 + uAudio * 0.38) * (0.28 + moonColumn * 0.72) * centerQuiet;
    vec3 ivoryLight = vec3(0.90, 0.88, 0.82);
    col += ivoryLight * (spec * 0.26 + softSpec * 0.055) * glintBoost;
    col += ivoryLight * rippleRingLight * (0.14 + moonColumn * 0.12 + uAudio * 0.08) * mix(0.68, 1.0, centerQuiet);

    // Subtle dark-mist veil hugging the shoreline.
    float shoreNoise = uFast > 0.5
      ? 0.5 + 0.35 * sin(uv.x * 9.0 + uTime * 0.18)
      : 0.5 + 0.5 * fbm(vec2(uv.x * 4.0 + uTime * 0.04, uv.y * 4.5));
    float shoreMist = exp(-pow((uv.y - 0.82) / 0.18, 2.0)) * shoreNoise;
    col += vec3(0.62, 0.60, 0.56) * shoreMist * 0.036;

    // Vignette blends seamlessly into the page's outer darkness.
    float sideFade = smoothstep(0.0, 0.22, uv.x) * smoothstep(1.0, 0.78, uv.x);
    float bottomShade = mix(1.0, 0.54, smoothstep(0.68, 1.0, depth));
    col *= mix(0.45, 1.0, sideFade) * bottomShade;

    float alpha = horizonMask * mix(0.68, 0.92, depth);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function InkWater({ quality }: { quality: RenderQuality }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduceMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
      });
    } catch {
      return;
    }

    const activeRenderer = renderer;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 760;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      isMobile
        ? quality === 'low'
          ? 0.62
          : 0.72
        : quality === 'high'
          ? 1.4
          : quality === 'medium'
            ? 1.15
            : 0.9,
    );
    activeRenderer.setPixelRatio(dpr);
    activeRenderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);

    const ripples = Array.from(
      { length: MAX_RIPPLES },
      () => new THREE.Vector4(-10, -10, -100, 0),
    );
    let rippleCursor = 0;

    let disposed = false;
    const loader = new THREE.TextureLoader();
    const reflectionTex = loader.load(
      siteConfig.background.fallbackImage,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        material.uniforms.uHasTexture.value = 1;
      },
    );

    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      transparent: true,
      depthTest: false,
      uniforms: {
        uReflection: { value: reflectionTex },
        uHasTexture: { value: 0 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uAudio: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uFast: { value: isMobile || quality === 'low' ? 1 : 0 },
        uRipples: { value: ripples },
      },
    });

    const quad = new THREE.Mesh(geometry, material);
    scene.add(quad);

    const start = performance.now();
    const getElapsed = () => (performance.now() - start) / 1000;

    const spawnRipple = (u: number, v: number, strength: number) => {
      ripples[rippleCursor].set(u, v, getElapsed(), strength);
      rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
    };

    let resizeRaf = 0;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      activeRenderer.setSize(w, h, false);
      material.uniforms.uResolution.value.set(w, h);
    };

    const scheduleResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(syncSize);
    };

    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(canvas);
    syncSize();

    const pointerTarget = new THREE.Vector2(0, 0);
    const pointerCurr = new THREE.Vector2(0, 0);
    let lastWakeTime = 0;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointerTarget.set(
        event.clientX / window.innerWidth - 0.5,
        event.clientY / window.innerHeight - 0.5,
      );

      const rect = canvas.getBoundingClientRect();
      if (
        event.clientY >= rect.top + rect.height * 0.14 &&
        event.clientY <= rect.bottom
      ) {
        const now = performance.now();
        if (now - lastWakeTime > 260) {
          lastWakeTime = now;
          const u = (event.clientX - rect.left) / Math.max(rect.width, 1);
          const v = 1 - (event.clientY - rect.top) / Math.max(rect.height, 1);
          spawnRipple(u, v, 0.42);
        }
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const u = (event.clientX - rect.left) / Math.max(rect.width, 1);
      const target = event.target instanceof Element ? event.target : null;
      const isUiControl = Boolean(
        target?.closest('button, a, .project-dialog, .project-card'),
      );
      if (event.clientY >= rect.top) {
        const v = 1 - (event.clientY - rect.top) / Math.max(rect.height, 1);
        spawnRipple(u, Math.min(0.88, Math.max(0.06, v)), 1.0);
        if (!isUiControl) inkSoundscape.playWaterDrop(u, 0.85);
      } else {
        // Click higher in the sky still sends a faint sympathetic ripple near the shoreline.
        spawnRipple(u, 0.62 + Math.random() * 0.18, 0.48);
        if (!isUiControl) inkSoundscape.playWaterDrop(u, 0.45);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let raf = 0;
    let nextDropAt = 0.8 + Math.random() * 1.4;
    let lastFrame = start;
    const minFrameMs = isMobile ? 32 : 0;

    const frame = (now: number) => {
      if (minFrameMs > 0 && now - lastFrame < minFrameMs) {
        if (!document.hidden) raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      const elapsed = (now - start) / 1000;
      const isTransitioning =
        document.documentElement.dataset.inkTransitioning === 'true';

      if (!document.hidden && !(isMobile && isTransitioning)) {
        // Ambient dew/raindrops occasionally kiss the water surface.
        if (elapsed >= nextDropAt) {
          spawnRipple(
            0.12 + Math.random() * 0.76,
            0.14 + Math.random() * 0.62,
            0.46 + Math.random() * 0.34,
          );
          nextDropAt =
            elapsed + (isMobile ? 2.8 : quality === 'high' ? 1.5 : 2.4) + Math.random() * 2.1;
        }

        pointerCurr.lerp(pointerTarget, Math.min(1, dt * 4));
        const audio = sampleAudioEnergy();
        material.uniforms.uTime.value = elapsed;
        material.uniforms.uAudio.value = audio.bass * 0.65 + audio.mid * 0.35;
        material.uniforms.uPointer.value.copy(pointerCurr);

        activeRenderer.render(scene, camera);
      }

      if (!document.hidden) raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        lastFrame = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      geometry.dispose();
      material.dispose();
      reflectionTex.dispose();
      activeRenderer.dispose();
    };
  }, [quality]);

  return <canvas ref={canvasRef} className="ink-water" aria-hidden="true" />;
}
