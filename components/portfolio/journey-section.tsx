'use client';

import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';

import { inkSoundscape } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';

// Each stop sits at a bend of the winding ink line. `dir` says whether the bend
// is a crest (card above) or a trough (card below). x/y are percentages that
// line up with the SVG path control points below.
const LAYOUT = [
  { x: 13, y: 64, dir: 'down' },
  { x: 38, y: 32, dir: 'up' },
  { x: 62, y: 64, dir: 'down' },
  { x: 87, y: 32, dir: 'up' },
] as const;

// Smooth serpentine through (130,256) (380,128) (620,256) (870,128) in a
// 1000x400 box, with gentle lead-in / lead-out at mid-height. Starts with a
// trough so the left-most card drops below the heading.
const PATH_D =
  'M 24 192 C 96 192 70 256 130 256 C 210 256 300 128 380 128 ' +
  'C 460 128 540 256 620 256 C 700 256 790 128 870 128 ' +
  'C 930 128 912 192 976 192';

const HEADING_WORDS = ['Steps', 'in', 'ink.'];

// Vertical bounds of PATH_D in SVG coordinates (128 = crest/top, 256 = trough/bottom).
const CREST_Y = 128;
const TROUGH_Y = 256;

const STOP_SVG_X = [130, 380, 620, 870] as const;

export function JourneySection({ current }: { current: boolean }) {
  const stops = siteConfig.journey.slice(0, LAYOUT.length);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [expandedMobile, setExpandedMobile] = useState<number>(stops.length - 1);
  const pulsePathRef = useRef<SVGPathElement>(null);
  const tracePathRef = useRef<SVGPathElement>(null);
  const cometRef = useRef<SVGCircleElement>(null);
  const stopLengthsRef = useRef<{ total: number; stops: number[] }>({
    total: 1200,
    stops: [220, 520, 800, 1080],
  });
  const beaconPos =
    focusedIndex !== null ? LAYOUT[focusedIndex] : LAYOUT[stops.length - 1];

  // Pre-compute exact SVG arc-length up to each milestone bend once for smooth trace illumination.
  useEffect(() => {
    const trace = tracePathRef.current;
    if (!trace) return;
    const total = trace.getTotalLength();
    if (!Number.isFinite(total) || total <= 1) return;

    const computed = STOP_SVG_X.map((targetX) => {
      let lo = 0;
      let hi = total;
      for (let step = 0; step < 18; step += 1) {
        const mid = (lo + hi) * 0.5;
        if (trace.getPointAtLength(mid).x < targetX) lo = mid;
        else hi = mid;
      }
      return (lo + hi) * 0.5;
    });
    stopLengthsRef.current = { total, stops: computed };
    trace.style.strokeDasharray = `${total.toFixed(1)}`;
    trace.style.strokeDashoffset = `${total.toFixed(1)}`;
  }, []);

  useEffect(() => {
    const trace = tracePathRef.current;
    if (!trace) return;
    const { total, stops: stopLens } = stopLengthsRef.current;
    if (focusedIndex === null || !current) {
      trace.style.strokeDashoffset = `${total.toFixed(1)}`;
      trace.style.opacity = '0';
      return;
    }
    const targetLen = stopLens[focusedIndex] ?? total;
    trace.style.strokeDashoffset = `${Math.max(0, total - targetLen).toFixed(1)}`;
    trace.style.opacity = '1';
  }, [current, focusedIndex]);

  useEffect(() => {
    const path = pulsePathRef.current;
    const comet = cometRef.current;
    if (!path || !comet) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!current || reduceMotion) {
      path.style.opacity = '0';
      comet.style.opacity = '0';
      return;
    }

    const totalLen = path.getTotalLength();
    if (!Number.isFinite(totalLen) || totalLen <= 1) return;

    let raf = 0;
    let s = 0;
    let velocity = 165;
    let pauseTimer = 1.15; // Let the base ink line finish drawing first.
    let last = performance.now();

    const hide = () => {
      path.style.opacity = '0';
      comet.style.opacity = '0';
    };
    hide();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      if (!document.hidden) {
        if (pauseTimer > 0) {
          pauseTimer -= dt;
          hide();
        } else {
          const clampedS = Math.min(totalLen, Math.max(0, s));
          const pPrev = path.getPointAtLength(Math.max(0, clampedS - 3));
          const pNext = path.getPointAtLength(Math.min(totalLen, clampedS + 3));
          const segLen = Math.max(
            Math.hypot(pNext.x - pPrev.x, pNext.y - pPrev.y),
            1e-4,
          );
          // In SVG, +Y points downward: sinTheta > 0 = downhill, sinTheta < 0 = uphill.
          const sinTheta = (pNext.y - pPrev.y) / segLen;
          const pt = path.getPointAtLength(clampedS);

          // Height-based target speed (energy conservation) + direct slope acceleration:
          // Slows dramatically climbing to crests (y=128), rushes fast down troughs (y=256).
          const depthRatio = Math.min(
            1,
            Math.max(0, (pt.y - CREST_Y) / (TROUGH_Y - CREST_Y)),
          );
          const slopeBoost = sinTheta > 0 ? sinTheta * 155 : sinTheta * 68;
          const targetSpeed = Math.min(
            390,
            Math.max(58, 72 + Math.pow(depthRatio, 1.3) * 235 + slopeBoost),
          );

          // Smooth inertial acceleration/deceleration along the curve.
          const accelRate = targetSpeed > velocity ? 5.2 : 6.4;
          velocity += (targetSpeed - velocity) * Math.min(1, dt * accelRate);
          s += velocity * dt;

          // Stretch glowing streak longer when rushing downhill, tighter when climbing uphill.
          const speedNorm = Math.min(1, Math.max(0, (velocity - 60) / 310));
          const tailLen = 26 + speedNorm * 66;

          const headFadeIn = Math.min(1, s / 42);
          const tailFadeOut = Math.min(
            1,
            Math.max(0, (totalLen + tailLen - s) / (tailLen * 1.15)),
          );
          const streakAlpha = headFadeIn * tailFadeOut * (0.68 + speedNorm * 0.28);

          path.style.strokeDasharray = `${tailLen.toFixed(1)} ${(totalLen + tailLen + 40).toFixed(1)}`;
          // Position dash so its leading edge sits right at arc-length `s`.
          path.style.strokeDashoffset = `${(tailLen - s).toFixed(1)}`;
          path.style.opacity = streakAlpha.toFixed(3);

          const headOnPath = s <= totalLen;
          if (headOnPath) {
            const headPt = path.getPointAtLength(s);
            comet.setAttribute('cx', headPt.x.toFixed(1));
            comet.setAttribute('cy', headPt.y.toFixed(1));
            comet.setAttribute('r', (1.9 + speedNorm * 1.1).toFixed(2));
            comet.style.opacity = (headFadeIn * (0.72 + speedNorm * 0.28)).toFixed(3);
          } else {
            comet.style.opacity = '0';
          }

          if (s >= totalLen + tailLen + 12) {
            s = 0;
            velocity = 165;
            pauseTimer = 0.65;
            hide();
          }
        }
      }

      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [current]);

  return (
    <section
      className={`scene journey-section ${current ? 'is-current' : ''}`}
      data-scene="journey"
      aria-labelledby="journey-heading"
      aria-hidden={!current}
    >
      <div className="section-heading journey-heading scene-reveal">
        <p>
          <span>02</span> 問道 · THE PATH
        </p>
        <h2 id="journey-heading" className="kinetic-heading">
          {HEADING_WORDS.map((word, index) => (
            <span key={word} className="word-mask">
              <span
                className="word-inner"
                style={{ '--word-i': index } as CSSProperties}
              >
                {word}
              </span>
            </span>
          ))}
        </h2>
        <p className="section-intro">
          No grand shortcut—just slow cultivation, one line of code at a time.
          Each bend of the mist marks a season of learning.
        </p>
      </div>

      <div
        className={`journey-trail ${focusedIndex !== null ? 'has-focus' : ''}`}
        data-native-scroll
      >
        <svg
          className="journey-path"
          viewBox="0 0 1000 400"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="journey-path-glow" d={PATH_D} />
          <path className="journey-path-line" d={PATH_D} />
          <path ref={tracePathRef} className="journey-path-trace" d={PATH_D} />
          <path ref={pulsePathRef} className="journey-path-pulse" d={PATH_D} />
          <circle ref={cometRef} className="journey-comet" cx="24" cy="192" r="2.2" />
        </svg>

        <span
          className={`journey-beacon ${focusedIndex !== null ? 'is-active' : ''}`}
          style={
            {
              '--beacon-x': `${beaconPos.x}%`,
              '--beacon-y': `${beaconPos.y}%`,
            } as CSSProperties
          }
          aria-hidden="true"
        />

        {stops.map((stop, index) => {
          const pos = LAYOUT[index];
          const isPresent = index === stops.length - 1;
          const isFocused = focusedIndex === index;
          const isExpanded = expandedMobile === index;
          return (
            <div
              key={stop.period}
              className={`journey-stop scene-reveal stop-${pos.dir} ${isPresent ? 'is-present' : ''} ${isFocused ? 'is-focused' : ''} ${isExpanded ? 'is-mobile-expanded' : ''}`}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'touch') {
                  setFocusedIndex(index);
                  inkSoundscape.playMilestoneChime(index);
                }
              }}
              onPointerLeave={() =>
                setFocusedIndex((prev) => (prev === index ? null : prev))
              }
              onFocus={() => setFocusedIndex(index)}
              onBlur={() =>
                setFocusedIndex((prev) => (prev === index ? null : prev))
              }
            >
              <span className="journey-stem" aria-hidden="true" />
              <span className="journey-node" aria-hidden="true">
                <i />
              </span>
              <div className="journey-card">
                <button
                  type="button"
                  className="journey-mobile-trigger"
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${stop.title}`}
                  onClick={() => {
                    setExpandedMobile((prev) => (prev === index ? -1 : index));
                    inkSoundscape.playPageTurn(1);
                  }}
                />
                <span className="journey-index" aria-hidden="true">
                  {stop.index}
                </span>
                <div className="journey-meta">
                  <span className="journey-period">{stop.period}</span>
                  <span
                    className={`journey-kind kind-${stop.kind.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {stop.kind}
                  </span>
                  <span className="journey-chevron" aria-hidden="true" />
                </div>
                <h3>{stop.title}</h3>
                <p className="journey-place">{stop.place}</p>
                <div className="journey-description-wrap">
                  <p className="journey-description">{stop.description}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="journey-footnote scene-reveal" aria-hidden="true">
        道阻且長 · THE PATH IS LONG, YET WE WALK
      </p>
    </section>
  );
}
