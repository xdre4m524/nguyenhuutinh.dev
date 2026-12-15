/* oxlint-disable next/no-img-element -- Fallback layer intentionally reuses the preloaded compressed WebP dragon artwork. */
'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import type { RenderQuality } from '@/hooks/use-performance-quality';

const DRAGON_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const DRAGON_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uReveal;
  uniform float uAudio;
  uniform vec2 uPointer;
  uniform float uPointerActive;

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
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(7.3, -4.1);
      a *= 0.5;
    }
    return v * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = vUv;

    // Keep the center around the portrait composed; undulate body, mane & tail.
    vec2 portraitCenter = vec2(0.55, 0.50);
    float distCenter = length((uv - portraitCenter) * vec2(1.45, 1.0));
    float outerMask = smoothstep(0.14, 0.48, distCenter);

    // Organic ink-in-wind serpentine wave.
    float w1 = sin(uv.x * 6.8 - uTime * 1.1 + uv.y * 2.6);
    float w2 = cos(uv.y * 7.8 + uTime * 0.82 - uv.x * 2.9);
    float breath = sin(uTime * 0.65) * 0.0025;
    vec2 wave = vec2(w2 * 0.0042, w1 * 0.0072 + breath) * outerMask * (1.0 + uAudio * 0.65);

    // Cursor wind ripple & moonlit rim illumination.
    vec2 pDiff = uv - uPointer;
    vec2 aspectDiff = pDiff * vec2(1.77, 1.0);
    float pDist = length(aspectDiff);
    float windField = exp(-(pDist * pDist) / 0.052) * uPointerActive;
    vec2 windPush = normalize(pDiff + vec2(1e-4)) * windField * 0.0075 * outerMask;

    vec2 sampleUv = clamp(uv + wave + windPush, vec2(0.002), vec2(0.998));
    vec4 tex = texture2D(uTexture, sampleUv);

    // Grayscale editorial ink-wash treatment matching the original dragon artwork.
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    lum = clamp((lum - 0.5) * 1.28 + 0.5, 0.0, 1.0) * 1.22;

    // Subtle moonlit highlight where the pointer glides over ink strokes + music shimmer.
    float strokeMask = smoothstep(0.18, 0.85, lum);
    float shimmer = windField * 0.28 + uAudio * 0.14 * outerMask;
    vec3 col = vec3(lum) * vec3(0.98, 0.965, 0.935) + vec3(0.95, 0.93, 0.88) * strokeMask * shimmer;

    // Calligraphic ink-dissolve mask during intro reveal (skip FBM once fully revealed).
    float revealAlpha = 1.0;
    if (uReveal < 0.995) {
      float dissolveNoise = fbm(uv * 5.2 + vec2(0.0, -uTime * 0.04));
      float radialOrder = clamp(distCenter * 0.58, 0.0, 0.65);
      float revealField = dissolveNoise * 0.55 + (1.0 - radialOrder) * 0.45;
      revealAlpha = smoothstep(1.0 - uReveal * 1.28, 1.18 - uReveal * 1.28, revealField);
    }

    // Soft border feathering so undulating waves never clip visibly at canvas edges.
    float edgeX = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x);
    float edgeY = smoothstep(0.0, 0.05, uv.y) * smoothstep(1.0, 0.95, uv.y);
    float alpha = tex.a * edgeX * edgeY * revealAlpha * 0.92;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function DragonCanvas({
  src,
  quality,
  active,
  revealed,
}: {
  src: string;
  quality: RenderQuality;
  active: boolean;
  revealed: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const activeRef = useRef(active);
  const revealedRef = useRef(revealed);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);

  useEffect(() => {
    if (quality === 'low') return;
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduceMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 760;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !isMobile,
        premultipliedAlpha: false,
      });
    } catch {
      renderer = null;
    }

    if (!renderer) {
      const fallbackFrame = requestAnimationFrame(() => setFallback(true));
      return () => cancelAnimationFrame(fallbackFrame);
    }
    const activeRenderer = renderer;

    const dpr = Math.min(
      window.devicePixelRatio || 1,
      isMobile ? 1 : quality === 'high' ? 1.75 : 1.35,
    );
    activeRenderer.setPixelRatio(dpr);
    activeRenderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);

    let disposed = false;
    const textureLoader = new THREE.TextureLoader();
    const texture = textureLoader.load(
      src,
      (loaded) => {
        if (disposed) {
          loaded.dispose();
          return;
        }
        loaded.minFilter = THREE.LinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        loaded.needsUpdate = true;
      },
      undefined,
      () => {
        if (!disposed) setFallback(true);
      },
    );

    const material = new THREE.ShaderMaterial({
      vertexShader: DRAGON_VERTEX,
      fragmentShader: DRAGON_FRAGMENT,
      transparent: true,
      depthTest: false,
      uniforms: {
        uTexture: { value: texture },
        uTime: { value: 0 },
        uReveal: { value: revealedRef.current ? 1 : 0 },
        uAudio: { value: 0 },
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uPointerActive: { value: 0 },
      },
    });

    const quad = new THREE.Mesh(geometry, material);
    scene.add(quad);

    let resizeRaf = 0;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      activeRenderer.setSize(w, h, false);
    };

    const scheduleResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(syncSize);
    };

    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(canvas);
    syncSize();

    const pointerTarget = new THREE.Vector2(0.5, 0.5);
    const pointerCurrent = new THREE.Vector2(0.5, 0.5);
    let pointerActive = 0;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !activeRef.current) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const u = (event.clientX - rect.left) / rect.width;
      const v = 1 - (event.clientY - rect.top) / rect.height;
      pointerTarget.set(u, v);
      if (u > -0.15 && u < 1.15 && v > -0.15 && v < 1.15) {
        pointerActive = 1;
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let raf = 0;
    const start = performance.now();
    let last = start;
    let revealProgress = revealedRef.current ? 1 : 0;
    const minFrameMs = isMobile ? 32 : 0;

    const frame = (now: number) => {
      if (minFrameMs > 0 && now - last < minFrameMs) {
        if (!document.hidden) raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const isTransitioning =
        document.documentElement.dataset.inkTransitioning === 'true';

      if (activeRef.current && !document.hidden && !(isMobile && isTransitioning)) {
        if (revealedRef.current && revealProgress < 1) {
          revealProgress = Math.min(1, revealProgress + dt * 0.72);
        }
        pointerCurrent.lerp(pointerTarget, Math.min(1, dt * 8));
        pointerActive *= Math.pow(0.28, dt);

        const audio = sampleAudioEnergy();
        material.uniforms.uTime.value = (now - start) / 1000;
        material.uniforms.uReveal.value =
          1 - Math.pow(1 - revealProgress, 2.4);
        material.uniforms.uAudio.value = audio.bass * 0.7 + audio.mid * 0.3;
        material.uniforms.uPointer.value.copy(pointerCurrent);
        material.uniforms.uPointerActive.value = pointerActive;

        activeRenderer.render(scene, camera);
      }

      if (!document.hidden) raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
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
      document.removeEventListener('visibilitychange', onVisibility);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      activeRenderer.dispose();
    };
  }, [quality, src]);

  if (quality === 'low' || fallback) {
    return (
      <img
        className="dragon-layer dragon-back"
        src={src}
        alt=""
        width="1280"
        height="720"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="dragon-layer dragon-back dragon-canvas"
      aria-hidden="true"
    />
  );
}
