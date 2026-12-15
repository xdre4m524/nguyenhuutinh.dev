'use client';

import { useEffect, useRef } from 'react';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import type { RenderQuality } from '@/hooks/use-performance-quality';

type MoteKind = 'firefly' | 'ember' | 'dust';

type Mote = {
  kind: MoteKind;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  z: number; // 0.25 (far) .. 1.0 (near)
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  wanderFreq: number;
  twinkleSpeed: number;
  baseAlpha: number;
};

type Leaf = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  length: number;
  width: number;
  angle: number;
  spin: number;
  tumble: number;
  tumbleSpeed: number;
  swayPhase: number;
  alpha: number;
  petal: boolean;
};

type Bird = {
  flockX: number;
  flockY: number;
  offsetX: number;
  offsetY: number;
  speed: number;
  size: number;
  flapPhase: number;
  flapSpeed: number;
  alpha: number;
  dir: 1 | -1;
};

type Lantern = {
  x: number;
  yRatio: number; // 0.68 .. 0.88 (lower water region)
  vx: number;
  size: number;
  phase: number;
  alpha: number;
};

function createGlowSprite(
  stops: ReadonlyArray<readonly [number, string]>,
  size = 48,
): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext('2d');
  if (!sctx) return sprite;
  const half = size * 0.5;
  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);
  return sprite;
}

export function InkEmbers({ quality }: { quality: RenderQuality }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduceMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 760;

    // Pre-bake radial glow stamps once so the rAF loop does zero gradient allocations.
    const fireflySprite = createGlowSprite([
      [0, 'rgba(255, 248, 224, 1)'],
      [0.32, 'rgba(235, 214, 158, 0.45)'],
      [1, 'rgba(235, 214, 158, 0)'],
    ]);
    const emberSprite = createGlowSprite([
      [0, 'rgba(236, 132, 106, 1)'],
      [0.38, 'rgba(194, 82, 65, 0.45)'],
      [1, 'rgba(194, 82, 65, 0)'],
    ]);
    const bokehSprite = createGlowSprite([
      [0, 'rgba(242, 239, 231, 1)'],
      [0.55, 'rgba(220, 216, 206, 0.35)'],
      [1, 'rgba(242, 239, 231, 0)'],
    ]);
    const lanternSprite = createGlowSprite([
      [0, 'rgba(255, 240, 210, 1)'],
      [0.32, 'rgba(232, 168, 112, 0.42)'],
      [1, 'rgba(232, 168, 112, 0)'],
    ]);

    const moteCount = isMobile
      ? quality === 'low'
        ? 18
        : 28
      : quality === 'high'
        ? 96
        : quality === 'medium'
          ? 58
          : 26;
    const leafCount = isMobile
      ? quality === 'low'
        ? 3
        : 5
      : quality === 'high'
        ? 14
        : quality === 'medium'
          ? 8
          : 4;
    const flockCount = isMobile
      ? quality === 'low'
        ? 0
        : 1
      : quality === 'high'
        ? 2
        : quality === 'medium'
          ? 1
          : 0;
    const lanternCount = isMobile
      ? quality === 'low'
        ? 0
        : 2
      : quality === 'high'
        ? 5
        : quality === 'medium'
          ? 3
          : 0;

    let width = 0;
    let height = 0;
    let motes: Mote[] = [];
    let leaves: Leaf[] = [];
    let birds: Bird[] = [];
    let lanterns: Lantern[] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerVx = 0;
    let pointerVy = 0;

    const seedScene = () => {
      motes = Array.from({ length: moteCount }, (_, index) => {
        const z = 0.28 + Math.random() * 0.72;
        const kind: MoteKind =
          index % 5 === 0 || index % 5 === 2
            ? 'firefly'
            : index % 6 === 1
              ? 'ember'
              : 'dust';
        const x = Math.random() * width;
        const y = Math.random() * height;
        return {
          kind,
          x,
          y,
          prevX: x,
          prevY: y,
          z,
          vx: (Math.random() - 0.5) * (kind === 'firefly' ? 22 : 9) * z,
          vy:
            kind === 'firefly'
              ? (Math.random() - 0.5) * 14 * z
              : -(9 + Math.random() * 18) * z,
          radius:
            (kind === 'firefly'
              ? 1.15 + Math.random() * 1.35
              : kind === 'ember'
                ? 1.1 + Math.random() * 1.25
                : 0.7 + Math.random() * 1.3) * z,
          phase: Math.random() * Math.PI * 2,
          wanderFreq: 0.45 + Math.random() * 0.9,
          twinkleSpeed:
            kind === 'firefly'
              ? 1.1 + Math.random() * 1.6
              : 0.8 + Math.random() * 1.5,
          baseAlpha:
            kind === 'firefly'
              ? 0.42 + Math.random() * 0.42
              : kind === 'ember'
                ? 0.34 + Math.random() * 0.34
                : 0.14 + Math.random() * 0.22,
        };
      });

      leaves = Array.from({ length: leafCount }, (_, index) => {
        const z = 0.45 + Math.random() * 0.55;
        const petal = index % 5 === 0;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          z,
          vx: -(14 + Math.random() * 20) * z,
          vy: (9 + Math.random() * 14) * z,
          length: (petal ? 6.5 + Math.random() * 4 : 11 + Math.random() * 8) * z,
          width: (petal ? 3.5 + Math.random() * 2 : 2.2 + Math.random() * 1.5) * z,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.9,
          tumble: Math.random() * Math.PI * 2,
          tumbleSpeed: 0.8 + Math.random() * 1.4,
          swayPhase: Math.random() * Math.PI * 2,
          alpha: (petal ? 0.34 : 0.26) + Math.random() * 0.24,
          petal,
        };
      });

      birds = [];
      for (let f = 0; f < flockCount; f += 1) {
        const dir: 1 | -1 = f % 2 === 0 ? 1 : -1;
        const flockX = dir === 1 ? width * (0.12 + f * 0.45) : width * 0.82;
        const flockY = height * (0.14 + f * 0.12 + Math.random() * 0.08);
        const speed = (14 + Math.random() * 9) * dir;
        const countInFlock = 3 + (f % 2) * 2;
        for (let b = 0; b < countInFlock; b += 1) {
          const rank = b - Math.floor(countInFlock / 2);
          birds.push({
            flockX,
            flockY,
            offsetX: -Math.abs(rank) * 24 * dir + (Math.random() - 0.5) * 10,
            offsetY: rank * 11 + (Math.random() - 0.5) * 6,
            speed,
            size: 4.5 + Math.random() * 3.2,
            flapPhase: Math.random() * Math.PI * 2,
            flapSpeed: 3.1 + Math.random() * 1.1,
            alpha: 0.22 + Math.random() * 0.16,
            dir,
          });
        }
      }

      lanterns = Array.from({ length: lanternCount }, (_, index) => ({
        x: width * (0.1 + (index / Math.max(lanternCount, 1)) * 0.82 + Math.random() * 0.06),
        yRatio: 0.69 + Math.random() * 0.17,
        vx: (index % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 3.2),
        size: 1.8 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.26 + Math.random() * 0.22,
      }));
    };

    const resize = () => {
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        isMobile ? 1 : quality === 'high' ? 1.5 : 1.2,
      );
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (motes.length === 0) seedScene();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (pointerX > -5000) {
        pointerVx = Math.max(-28, Math.min(28, event.clientX - pointerX));
        pointerVy = Math.max(-28, Math.min(28, event.clientY - pointerY));
      }
      pointerX = event.clientX;
      pointerY = event.clientY;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const cx = event.clientX;
      const cy = event.clientY;
      for (const m of motes) {
        const dx = m.x - cx;
        const dy = m.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 210 && dist > 1) {
          const force = ((210 - dist) / 210) * 58 * m.z;
          m.vx += (dx / dist) * force;
          m.vy += (dy / dist) * force;
        }
      }
      for (const leaf of leaves) {
        const dx = leaf.x - cx;
        const dy = leaf.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 240 && dist > 1) {
          const force = ((240 - dist) / 240) * 72 * leaf.z;
          leaf.vx += (dx / dist) * force;
          leaf.vy += (dy / dist) * force;
          leaf.spin += (Math.random() - 0.5) * 2.2;
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let raf = 0;
    let last = performance.now();
    const minFrameMs = isMobile ? 32 : 0;

    const draw = (now: number) => {
      if (minFrameMs > 0 && now - last < minFrameMs) {
        if (!document.hidden) raf = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (
        isMobile &&
        document.documentElement.dataset.inkTransitioning === 'true'
      ) {
        if (!document.hidden) raf = requestAnimationFrame(draw);
        return;
      }
      const time = now * 0.001;
      const audio = sampleAudioEnergy();
      const beat = audio.bass * 0.72 + audio.mid * 0.28;

      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      pointerVx *= 0.85;
      pointerVy *= 0.85;

      // 1. Distant ink cranes / swallows gliding high across the mountain mist.
      for (const bird of birds) {
        bird.flockX += bird.speed * dt;
        const bx = bird.flockX + bird.offsetX;
        const by =
          bird.flockY +
          bird.offsetY +
          Math.sin(time * 0.9 + bird.flapPhase) * 4.5;

        if (bird.dir === 1 && bird.flockX > width + 180) {
          bird.flockX = -180;
          bird.flockY = height * (0.12 + Math.random() * 0.26);
        } else if (bird.dir === -1 && bird.flockX < -180) {
          bird.flockX = width + 180;
          bird.flockY = height * (0.12 + Math.random() * 0.26);
        }

        const flap = Math.sin(time * bird.flapSpeed + bird.flapPhase);
        const wingLift = flap * bird.size * 0.62;
        const span = bird.size;
        const edgeFade =
          Math.min(1, Math.max(0, bx / 120)) *
          Math.min(1, Math.max(0, (width - bx) / 120));

        if (edgeFade > 0.02) {
          ctx.save();
          ctx.translate(bx, by);
          ctx.strokeStyle = `rgba(226, 222, 212, ${(bird.alpha * edgeFade).toFixed(3)})`;
          ctx.lineWidth = 1.05;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-span, -wingLift);
          ctx.quadraticCurveTo(-span * 0.42, -Math.abs(wingLift) * 0.65 - 1.2, 0, 0.4);
          ctx.quadraticCurveTo(span * 0.42, -Math.abs(wingLift) * 0.65 - 1.2, span, -wingLift);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Tiny floating water-lantern glows & reflections along the lower ink lake.
      for (const lantern of lanterns) {
        lantern.x += lantern.vx * dt;
        if (lantern.x < -30) lantern.x = width + 30;
        if (lantern.x > width + 30) lantern.x = -30;

        const ly =
          height * lantern.yRatio + Math.sin(time * 0.8 + lantern.phase) * 2.2;
        const flicker =
          0.74 + 0.26 * Math.sin(time * 2.4 + lantern.phase) + beat * 0.22;
        const a = Math.min(0.8, lantern.alpha * flicker);

        // Shimmering vertical reflection on the water beneath the lantern (zero gradient allocation).
        const reflH = 18 + lantern.size * 8;
        const swayW = lantern.size * (1.2 + 0.35 * Math.sin(time * 3.1 + lantern.phase));
        ctx.fillStyle = 'rgb(244, 214, 166)';
        ctx.globalAlpha = a * 0.42;
        ctx.fillRect(lantern.x - swayW * 0.5, ly + 1, swayW, reflH * 0.48);
        ctx.globalAlpha = a * 0.16;
        ctx.fillRect(lantern.x - swayW * 0.4, ly + 1 + reflH * 0.48, swayW * 0.8, reflH * 0.52);

        // Soft warm orb via pre-baked radial sprite.
        const orbRad = lantern.size * 5.2;
        ctx.globalAlpha = a;
        ctx.drawImage(
          lanternSprite,
          lantern.x - orbRad,
          ly - orbRad,
          orbRad * 2,
          orbRad * 2,
        );
      }
      ctx.globalAlpha = 1;

      // 3. Drifting ink bamboo leaves & subtle plum petals tumbling in night breeze.
      for (const leaf of leaves) {
        const dx = leaf.x - pointerX;
        const dy = leaf.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 170 && dist > 1) {
          const push = ((170 - dist) / 170) * leaf.z;
          leaf.vx += ((dx / dist) * 30 + pointerVx * 1.8) * push * dt;
          leaf.vy += ((dy / dist) * 30 + pointerVy * 1.8) * push * dt;
        }

        const gustX = -(16 + Math.sin(time * 0.55 + leaf.swayPhase) * 9 + beat * 8) * leaf.z;
        const gustY = (10 + Math.cos(time * 0.72 + leaf.swayPhase) * 6) * leaf.z;
        leaf.vx += (gustX - leaf.vx) * Math.min(1, dt * 1.4);
        leaf.vy += (gustY - leaf.vy) * Math.min(1, dt * 1.4);

        leaf.x += leaf.vx * dt;
        leaf.y += leaf.vy * dt;
        leaf.angle += leaf.spin * dt;
        leaf.tumble += leaf.tumbleSpeed * dt;

        if (leaf.x < -30 || leaf.y > height + 30) {
          if (Math.random() < 0.55) {
            leaf.x = width + 24;
            leaf.y = Math.random() * height * 0.85;
          } else {
            leaf.x = width * (0.2 + Math.random() * 0.85);
            leaf.y = -24;
          }
        }

        const fold = 0.28 + 0.72 * Math.abs(Math.cos(leaf.tumble));
        const a = Math.min(0.75, leaf.alpha * (0.75 + fold * 0.35));

        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.angle);
        ctx.scale(1, fold);
        ctx.beginPath();
        if (leaf.petal) {
          ctx.moveTo(0, -leaf.width);
          ctx.bezierCurveTo(leaf.length * 0.6, -leaf.width, leaf.length, 0, 0, leaf.width);
          ctx.bezierCurveTo(-leaf.length * 0.45, leaf.width * 0.6, -leaf.length * 0.45, -leaf.width * 0.6, 0, -leaf.width);
          ctx.fillStyle = `rgba(218, 124, 108, ${(a * 0.75).toFixed(3)})`;
        } else {
          ctx.moveTo(-leaf.length * 0.55, 0);
          ctx.quadraticCurveTo(0, -leaf.width, leaf.length * 0.55, 0);
          ctx.quadraticCurveTo(0, leaf.width, -leaf.length * 0.55, 0);
          ctx.fillStyle = `rgba(226, 222, 212, ${(a * 0.62).toFixed(3)})`;
        }
        ctx.fill();
        ctx.restore();
      }

      // 4. Fireflies (with organic wandering trails), vermilion embers & bokeh dust.
      for (const m of motes) {
        m.prevX = m.x;
        m.prevY = m.y;

        const dx = m.x - pointerX;
        const dy = m.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 145 && dist > 0.5) {
          const push = ((145 - dist) / 145) * m.z;
          m.vx += ((dx / dist) * 28 + pointerVx * 1.4) * push * dt;
          m.vy += ((dy / dist) * 28 + pointerVy * 1.4) * push * dt;
        }

        if (m.kind === 'firefly') {
          const targetVx =
            Math.sin(time * m.wanderFreq + m.phase) * 22 * m.z +
            Math.cos(time * 0.35 + m.phase * 1.7) * 10 * m.z;
          const targetVy =
            Math.cos(time * (m.wanderFreq * 0.85) + m.phase) * 14 * m.z -
            (3 + beat * 8) * m.z;
          m.vx += (targetVx - m.vx) * Math.min(1, dt * 1.8);
          m.vy += (targetVy - m.vy) * Math.min(1, dt * 1.8);
        } else {
          const targetVx = Math.sin(time * 0.45 + m.phase) * 10 * m.z;
          const targetVy = -(10 + beat * 16) * m.z;
          m.vx += (targetVx - m.vx) * Math.min(1, dt * 1.6);
          m.vy += (targetVy - m.vy) * Math.min(1, dt * 1.4);
        }

        m.x += m.vx * dt;
        m.y += m.vy * dt;

        if (m.y < -22) {
          m.y = height + 18;
          m.prevY = m.y;
          m.x = Math.random() * width;
          m.prevX = m.x;
        } else if (m.y > height + 22) {
          m.y = -18;
          m.prevY = m.y;
        }
        if (m.x < -22) {
          m.x = width + 18;
          m.prevX = m.x;
        } else if (m.x > width + 22) {
          m.x = -18;
          m.prevX = m.x;
        }

        const pulse =
          m.kind === 'firefly'
            ? Math.pow(0.5 + 0.5 * Math.sin(time * m.twinkleSpeed + m.phase), 1.6)
            : 0.52 + 0.48 * Math.sin(time * m.twinkleSpeed + m.phase);
        const alpha = Math.min(
          0.95,
          m.baseAlpha * (0.22 + 0.78 * pulse) * (1 + beat * (m.kind === 'dust' ? 0.35 : 0.85)),
        );
        const r = m.radius * (1 + beat * 0.25);

        if (m.kind === 'firefly') {
          // Subtle luminous motion tail behind each firefly.
          const tailX = m.x - (m.x - m.prevX) * 4.5;
          const tailY = m.y - (m.y - m.prevY) * 4.5;
          ctx.globalAlpha = alpha * 0.34;
          ctx.strokeStyle = 'rgb(246, 234, 198)';
          ctx.lineWidth = r * 0.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();

          const haloRad = r * 4.4;
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            fireflySprite,
            m.x - haloRad,
            m.y - haloRad,
            haloRad * 2,
            haloRad * 2,
          );
        } else if (m.kind === 'ember') {
          const glowRad = r * 4.2;
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            emberSprite,
            m.x - glowRad,
            m.y - glowRad,
            glowRad * 2,
            glowRad * 2,
          );
        } else if (m.z > 0.72) {
          const bokehRad = r * 2.6;
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            bokehSprite,
            m.x - bokehRad,
            m.y - bokehRad,
            bokehRad * 2,
            bokehRad * 2,
          );
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = 'rgb(242, 239, 231)';
          ctx.beginPath();
          ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      if (!document.hidden) raf = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [quality]);

  return <canvas ref={canvasRef} className="ink-embers" aria-hidden="true" />;
}
