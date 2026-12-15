'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

import { sampleAudioEnergy } from '@/lib/audio-reactive';
import type { RenderQuality } from '@/hooks/use-performance-quality';

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Pass 1: Velocity field simulation with self-advection, vorticity confinement,
// smoke buoyancy, cursor momentum wake, and randomized organic click impulses.
// Stored encoded in RG as (v * 0.5 + 0.5) so it works on both HalfFloat & 8-bit.
const VELOCITY_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uVel;
  uniform sampler2D uDye;
  uniform vec2 uVelRes;
  uniform vec2 uPointer;
  uniform vec2 uPointerPrev;
  uniform vec2 uPointerVel;
  uniform vec2 uBurstPos;
  uniform float uBurstForce;
  uniform vec4 uBurstParams; // x = seed, y = angle, z = spinDir (-1/1), w = style (0..3)
  uniform float uTime;
  uniform float uDt;
  uniform float uActivity;
  uniform float uAudio;

  vec2 decodeVel(vec2 enc) {
    return (enc - 0.5) * 2.0;
  }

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

  float sampleCurl(vec2 uv, vec2 texel) {
    float vR = decodeVel(texture2D(uVel, uv + vec2(texel.x, 0.0)).rg).y;
    float vL = decodeVel(texture2D(uVel, uv - vec2(texel.x, 0.0)).rg).y;
    float vU = decodeVel(texture2D(uVel, uv + vec2(0.0, texel.y)).rg).x;
    float vD = decodeVel(texture2D(uVel, uv - vec2(0.0, texel.y)).rg).x;
    return 0.5 * ((vR - vL) - (vU - vD));
  }

  float segmentDistSq(vec2 cuv, vec2 a, vec2 b) {
    vec2 pa = cuv - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    vec2 diff = pa - ba * h;
    return dot(diff, diff);
  }

  void main() {
    vec2 texel = 1.0 / uVelRes;
    float aspect = uVelRes.x / uVelRes.y;
    vec2 cuv = vec2(vUv.x * aspect, vUv.y);

    // Self-advect velocity field.
    vec2 currVel = decodeVel(texture2D(uVel, vUv).rg);
    vec2 advUv = vUv - vec2(currVel.x / aspect, currVel.y) * uDt * 0.42;
    vec2 vel = decodeVel(texture2D(uVel, advUv).rg);

    // Vorticity confinement: amplifies swirling eddies so smoke curls organically.
    float cC = sampleCurl(advUv, texel);
    float cL = abs(sampleCurl(advUv - vec2(texel.x, 0.0), texel));
    float cR = abs(sampleCurl(advUv + vec2(texel.x, 0.0), texel));
    float cD = abs(sampleCurl(advUv - vec2(0.0, texel.y), texel));
    float cU = abs(sampleCurl(advUv + vec2(0.0, texel.y), texel));
    vec2 grad = vec2(cR - cL, cU - cD);
    float gradLen = length(grad) + 1e-4;
    vec2 nGrad = grad / gradLen;
    vec2 vortForce = vec2(nGrad.y, -nGrad.x) * cC * (1.85 + uAudio * 0.85);
    vel += vortForce * uDt * 16.0;

    // Subtle thermal buoyancy + ambient air currents boosted gently by music.
    float smoke = texture2D(uDye, advUv).r;
    vel.y += smoke * (0.20 + uAudio * 0.16) * uDt;
    float nWindX = noise(cuv * 2.4 + vec2(uTime * 0.12, -uTime * 0.09));
    float nWindY = noise(cuv * 2.4 + vec2(-uTime * 0.08 + 11.7, uTime * 0.11));
    vel += vec2(nWindX, nWindY) * (0.14 + uAudio * 0.20) * uDt;

    // Viscous damping.
    vel *= pow(0.30, uDt);

    // Pointer momentum wake.
    vec2 pa = vec2(uPointer.x * aspect, uPointer.y);
    vec2 pb = vec2(uPointerPrev.x * aspect, uPointerPrev.y);
    float segLen = length(pa - pb);
    float speed = segLen / max(uDt, 0.004);
    float moveGain = smoothstep(0.015, 0.28, speed);

    if (uActivity > 0.001 && moveGain > 0.001) {
      float d2 = segmentDistSq(cuv, pb, pa);
      float w = exp(-d2 / 0.00145) * uActivity * moveGain;
      vec2 pv = uPointerVel * 1.1;
      float pvLen = length(pv);
      if (pvLen > 0.95) pv *= 0.95 / pvLen;
      vel += pv * w * 0.82;
    }

    // Compact, isotropic, randomized click burst impulse (4 organic archetypes).
    if (uBurstForce > 0.005) {
      vec2 bp = vec2(uBurstPos.x * aspect, uBurstPos.y);
      vec2 diff = cuv - bp;
      float dist = length(diff);
      vec2 radial = diff / max(dist, 1e-4);
      float seed = uBurstParams.x;
      float angle = uBurstParams.y;
      float spin = uBurstParams.z;
      float style = uBurstParams.w;

      vec2 tangent = vec2(-radial.y, radial.x) * spin;
      vec2 dir = vec2(cos(angle), sin(angle));
      vec2 perp = vec2(-dir.y, dir.x);

      // Noise breaks up symmetry so every click curls differently.
      float n1 = noise(diff * 26.0 + vec2(seed, -seed * 0.7));
      float n2 = noise(diff * 42.0 + vec2(-seed * 1.3, seed * 0.9));
      vec2 jitter = vec2(n1, n2) * 0.34;
      float falloff = exp(-(dist * dist) / 0.00095);

      vec2 impulse = vec2(0.0);
      if (style < 0.5) {
        // Style 0: Whispering plume pushed along a random gust + gentle curl.
        float lobe = exp(-(dist * dist) / 0.0011);
        impulse = (dir * 0.58 + tangent * 0.26 + radial * 0.18 + jitter) * lobe;
      } else if (style < 1.5) {
        // Style 1: Compact spiral incense swirl.
        float swirlRing = exp(-pow((dist - 0.014) / 0.022, 2.0));
        impulse = (tangent * 0.62 + radial * 0.22 + jitter * 0.85) * swirlRing;
      } else if (style < 2.5) {
        // Style 2: Organic ink-drop bloom with irregular feathery lobes.
        float warp = 0.65 + 0.55 * n1;
        impulse = (radial * (0.42 * warp) + tangent * (0.28 * n2) + jitter * 0.9) * falloff;
      } else {
        // Style 3: Twin opposing dragon-whisker tendrils along a random diagonal.
        float side = sign(dot(diff, dir) + 1e-4);
        float spread = exp(-(dist * dist) / 0.0012);
        impulse = (dir * (side * 0.56) + perp * (0.32 * spin * sin(dist * 70.0 + seed)) + jitter * 0.7) * spread;
      }

      vel += impulse * uBurstForce * 0.62;
    }

    // Circular magnitude clamp (never component-wise box clamp) to keep flow isotropic.
    float vLen = length(vel);
    if (vLen > 0.94) {
      vel *= 0.94 / vLen;
    }

    gl_FragColor = vec4(vel * 0.5 + 0.5, 0.0, 1.0);
  }
`;

// Pass 2: High-res smoke density (R) + age (G) advection, progressive wispy
// diffusion, pointer ribbon injection, and compact randomized click ink-wisps.
const DYE_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uPrev;
  uniform sampler2D uVel;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec2 uPointerPrev;
  uniform vec2 uBurstPos;
  uniform float uBurstDye;
  uniform vec4 uBurstParams; // x = seed, y = angle, z = spinDir, w = style (0..3)
  uniform float uTime;
  uniform float uDt;
  uniform float uActivity;
  uniform float uAudio;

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
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec2(5.7, -3.9);
      a *= 0.48;
    }
    return v;
  }

  vec2 fineCurl(vec2 p) {
    float e = 0.075;
    float n1 = noise(p + vec2(0.0, e));
    float n2 = noise(p - vec2(0.0, e));
    float n3 = noise(p + vec2(e, 0.0));
    float n4 = noise(p - vec2(e, 0.0));
    return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
  }

  float segmentDistSq(vec2 cuv, vec2 a, vec2 b) {
    vec2 pa = cuv - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    vec2 diff = pa - ba * h;
    return dot(diff, diff);
  }

  void main() {
    vec2 texel = 1.0 / uResolution;
    float aspect = uResolution.x / uResolution.y;
    vec2 cuv = vec2(vUv.x * aspect, vUv.y);

    vec4 curr = texture2D(uPrev, vUv);
    float prevAge = curr.g;

    vec2 fluidVel = (texture2D(uVel, vUv).rg - 0.5) * 2.0;
    vec2 microCurl = fineCurl(cuv * 4.4 + vec2(uTime * 0.06, -uTime * 0.09));
    vec2 totalVel = fluidVel * 0.68 + microCurl * mix(0.14, 0.44 + uAudio * 0.2, prevAge);
    totalVel.y += mix(0.025, 0.068, prevAge);

    vec2 advUv = vUv - vec2(totalVel.x / aspect, totalVel.y) * uDt * 0.44;
    vec4 adv = texture2D(uPrev, advUv);

    // Progressive smoke dispersion: structured ribbon when fresh, lush mist as it ages.
    float diffAmt = mix(0.03, 0.23, smoothstep(0.06, 0.88, adv.g));
    float avg =
      (texture2D(uPrev, advUv - vec2(texel.x, 0.0)).r +
        texture2D(uPrev, advUv + vec2(texel.x, 0.0)).r +
        texture2D(uPrev, advUv - vec2(0.0, texel.y)).r +
        texture2D(uPrev, advUv + vec2(0.0, texel.y)).r) * 0.25;
    float dye = mix(adv.r, avg, diffAmt);

    // Graceful slow fade (~2s curling plume).
    dye *= pow(0.46, uDt);
    float age = clamp(adv.g + uDt * 0.48, 0.0, 1.0);
    if (dye < 0.002) {
      age = 1.0;
    }

    // Sweet-spot smoky ribbon along cursor path (balanced thickness + wispy veil).
    vec2 pa = vec2(uPointer.x * aspect, uPointer.y);
    vec2 pb = vec2(uPointerPrev.x * aspect, uPointerPrev.y);
    float segLen = length(pa - pb);
    float speed = segLen / max(uDt, 0.004);
    float moveGain = smoothstep(0.015, 0.28, speed);

    if (uActivity > 0.001 && moveGain > 0.001) {
      float d2 = segmentDistSq(cuv, pb, pa);
      float taper = mix(1.0, 0.56, clamp(speed * 0.48, 0.0, 1.0));
      float coreRadius = 0.000105 * taper;
      float veilRadius = 0.00046 * taper;

      float wisp = 0.78 + 0.36 * noise(cuv * 18.0 + vec2(uTime * 1.1, -uTime * 0.85));
      float core = exp(-d2 / coreRadius);
      float veil = exp(-d2 / veilRadius) * 0.34;
      float dtScale = mix(0.65, 1.0, clamp(uDt * 60.0, 0.35, 1.15));
      float inject = (core * 0.78 + veil) * wisp * uActivity * moveGain * dtScale;

      dye = min(1.0, dye + inject * 0.94);
      age = mix(age, 0.0, clamp((core * 1.1 + veil * 0.5) * uActivity * moveGain, 0.0, 1.0));
    }

    // Compact, translucent, randomized click ink-smoke wisps (4 distinct patterns).
    if (uBurstDye > 0.01) {
      vec2 bp = vec2(uBurstPos.x * aspect, uBurstPos.y);
      vec2 diff = cuv - bp;
      float seed = uBurstParams.x;
      float angle = uBurstParams.y;
      float spin = uBurstParams.z;
      float style = uBurstParams.w;

      // Rotate coordinates into the click's random orientation & domain-warp organically.
      float ca = cos(-angle);
      float sa = sin(-angle);
      vec2 local = vec2(diff.x * ca - diff.y * sa, diff.x * sa + diff.y * ca);
      vec2 warp = vec2(
        fbm(local * 36.0 + vec2(seed, 3.1)),
        fbm(local * 36.0 + vec2(-seed * 0.8, 9.4))
      ) * 0.0095;
      vec2 wLocal = local + warp;
      float wDist = length(wLocal);
      float theta = atan(wLocal.y, wLocal.x);
      float wispyTex = 0.55 + 0.45 * fbm(wLocal * 44.0 + vec2(seed * 1.7, -seed));

      float shape = 0.0;
      if (style < 0.5) {
        // Style 0: Delicate asymmetric crescent smoke puff drifting along random angle.
        vec2 stretched = vec2((wLocal.x - 0.008) * 0.62, wLocal.y * 1.35);
        float core = exp(-dot(stretched, stretched) / 0.00018);
        float tail = exp(-dot(wLocal + vec2(0.012, 0.0), wLocal + vec2(0.012, 0.0)) / 0.00028) * 0.48;
        shape = (core + tail) * wispyTex;
      } else if (style < 1.5) {
        // Style 1: Delicate 2-3 arm incense spiral swirl.
        float arms = 2.0 + floor(fract(seed * 0.37) * 2.0);
        float spiral = 0.5 + 0.5 * cos(theta * arms - wDist * 125.0 * spin + seed);
        float envelope = exp(-pow((wDist - 0.012) / 0.013, 2.0));
        float knot = exp(-(wDist * wDist) / 0.00009) * 0.55;
        shape = (envelope * pow(spiral, 1.45) * 0.85 + knot) * wispyTex;
      } else if (style < 2.5) {
        // Style 2: Feathery ink-drop bloom with irregular fractured wisps.
        float lobes =
          0.55 +
          0.25 * sin(theta * 3.0 + seed) +
          0.20 * cos(theta * 5.0 - seed * 1.3);
        float radius = 0.015 * clamp(lobes, 0.35, 1.15);
        float drop = exp(-(wDist * wDist) / max(radius * radius, 0.00004));
        float halo = exp(-pow((wDist - radius * 1.25) / 0.008, 2.0)) * 0.42;
        shape = (drop * 0.72 + halo) * wispyTex;
      } else {
        // Style 3: Twin graceful opposing wisps curving like ink brush flicks.
        float arcA = segmentDistSq(wLocal, vec2(-0.024, -0.004 * spin), vec2(0.024, 0.004 * spin));
        float ribbon = exp(-arcA / 0.000075);
        float mist = exp(-arcA / 0.00032) * 0.38;
        shape = (ribbon * 0.82 + mist) * wispyTex;
      }

      float burstInject = clamp(shape * uBurstDye * 0.58, 0.0, 0.62);
      dye = min(0.88, dye + burstInject);
      age = mix(age, 0.14, clamp(burstInject * 1.4, 0.0, 1.0));
    }

    gl_FragColor = vec4(clamp(dye, 0.0, 1.0), clamp(age, 0.0, 1.0), 0.0, 1.0);
  }
`;

// Pass 3: 3D moonlit volumetric shading of the curling smoke plume.
const DISPLAY_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uDye;
  uniform vec2 uResolution;
  uniform float uIntensity;
  uniform float uTime;
  uniform float uAudio;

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

  void main() {
    vec2 texel = 1.0 / uResolution;
    float aspect = uResolution.x / uResolution.y;
    vec2 cuv = vec2(vUv.x * aspect, vUv.y);

    vec4 center = texture2D(uDye, vUv);
    float age = center.g;

    float spread = mix(0.85, 2.2, age);
    vec2 stepUv = texel * spread;
    float sL = texture2D(uDye, vUv - vec2(stepUv.x, 0.0)).r;
    float sR = texture2D(uDye, vUv + vec2(stepUv.x, 0.0)).r;
    float sD = texture2D(uDye, vUv - vec2(0.0, stepUv.y)).r;
    float sU = texture2D(uDye, vUv + vec2(0.0, stepUv.y)).r;

    float blur =
      center.r * 0.42 +
      (sL + sR + sD + sU) * 0.11 +
      (texture2D(uDye, vUv + vec2(stepUv.x, stepUv.y)).r +
        texture2D(uDye, vUv - vec2(stepUv.x, stepUv.y)).r +
        texture2D(uDye, vUv + vec2(stepUv.x, -stepUv.y)).r +
        texture2D(uDye, vUv - vec2(stepUv.x, -stepUv.y)).r) * 0.035;

    float d = mix(center.r, blur, mix(0.25, 0.82, age));

    // Silky internal fibrous smoke wisps.
    float wisp =
      noise(cuv * 9.5 + vec2(uTime * 0.12, -uTime * 0.22)) * 0.65 +
      noise(cuv * 20.0 + vec2(-uTime * 0.16, -uTime * 0.34)) * 0.35;
    float sculpted = max(0.0, d * (0.86 + 0.28 * wisp));

    // Pseudo-3D volumetric lighting from density slope so smoke curls catch moonlight.
    vec3 normal = normalize(vec3((sL - sR) * 4.2, (sD - sU) * 4.2, 0.46));
    float moonlight = clamp(dot(normal, normalize(vec3(-0.42, 0.74, 0.52))), 0.0, 1.0);
    float rim = pow(moonlight, 1.6);

    float veilAlpha = smoothstep(0.012, 0.48, sculpted);
    float coreAlpha = smoothstep(0.16, 0.86, sculpted) * 0.45;
    float alpha = (pow(veilAlpha, 1.15) * 0.74 + coreAlpha) * mix(1.0, 0.72, age);

    vec3 shadowCol = vec3(0.46, 0.46, 0.44);
    vec3 mistCol = vec3(0.74, 0.72, 0.68);
    vec3 highlightCol = vec3(0.96, 0.94, 0.89);
    vec3 col = mix(shadowCol, mistCol, smoothstep(0.06, 0.65, sculpted));
    col = mix(col, highlightCol, rim * (0.55 + uAudio * 0.25) * (1.0 - age * 0.35));

    gl_FragColor = vec4(col, clamp(alpha * uIntensity, 0.0, 1.0));
  }
`;

function pickRenderTargetType(
  renderer: THREE.WebGLRenderer,
): THREE.TextureDataType {
  const gl = renderer.getContext();
  const supportsHalfFloat = renderer.capabilities.isWebGL2
    ? Boolean(
        renderer.extensions.get('EXT_color_buffer_float') ||
          renderer.extensions.get('EXT_color_buffer_half_float'),
      )
    : Boolean(
        renderer.extensions.get('OES_texture_half_float') &&
          renderer.extensions.get('OES_texture_half_float_linear') &&
          renderer.extensions.get('EXT_color_buffer_half_float'),
      );

  if (!supportsHalfFloat) return THREE.UnsignedByteType;

  const probe = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  renderer.setRenderTarget(probe);
  const complete =
    gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  renderer.setRenderTarget(null);
  probe.dispose();

  return complete ? THREE.HalfFloatType : THREE.UnsignedByteType;
}

export function InkFluid({ quality }: { quality: RenderQuality }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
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

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 760;
    const simScale = isMobile
      ? 0.28
      : quality === 'high'
        ? 0.64
        : quality === 'medium'
          ? 0.48
          : 0.34;
    const maxSim = isMobile
      ? 240
      : quality === 'high'
        ? 768
        : quality === 'medium'
          ? 520
          : 340;
    const intensity = quality === 'low' ? 0.56 : 0.74;

    renderer.setClearColor(0x000000, 0);
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      isMobile ? 0.72 : quality === 'high' ? 1.5 : 1.2,
    );
    renderer.setPixelRatio(dpr);

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);

    const rtType = pickRenderTargetType(renderer);
    const rtOptions: THREE.RenderTargetOptions = {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };

    let simW = 2;
    let simH = 2;
    let velW = 2;
    let velH = 2;
    let velA = new THREE.WebGLRenderTarget(velW, velH, rtOptions);
    let velB = new THREE.WebGLRenderTarget(velW, velH, rtOptions);
    let dyeA = new THREE.WebGLRenderTarget(simW, simH, rtOptions);
    let dyeB = new THREE.WebGLRenderTarget(simW, simH, rtOptions);

    const clearVel = (target: THREE.WebGLRenderTarget) => {
      renderer.setRenderTarget(target);
      renderer.setClearColor(new THREE.Color(0.5, 0.5, 0), 1);
      renderer.clear(true, false, false);
    };
    const clearDye = (target: THREE.WebGLRenderTarget) => {
      renderer.setRenderTarget(target);
      renderer.setClearColor(new THREE.Color(0, 1, 0), 1);
      renderer.clear(true, false, false);
    };

    const resetBuffers = () => {
      clearVel(velA);
      clearVel(velB);
      clearDye(dyeA);
      clearDye(dyeB);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
    };

    const burstParams = new THREE.Vector4(0, 0, 1, 0);

    const velMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: VELOCITY_FRAGMENT,
      uniforms: {
        uVel: { value: velA.texture },
        uDye: { value: dyeA.texture },
        uVelRes: { value: new THREE.Vector2(velW, velH) },
        uPointer: { value: new THREE.Vector2(-1, -1) },
        uPointerPrev: { value: new THREE.Vector2(-1, -1) },
        uPointerVel: { value: new THREE.Vector2(0, 0) },
        uBurstPos: { value: new THREE.Vector2(-1, -1) },
        uBurstForce: { value: 0 },
        uBurstParams: { value: burstParams },
        uTime: { value: 0 },
        uDt: { value: 0.016 },
        uActivity: { value: 0 },
        uAudio: { value: 0 },
      },
      depthTest: false,
    });

    const dyeMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: DYE_FRAGMENT,
      uniforms: {
        uPrev: { value: dyeA.texture },
        uVel: { value: velB.texture },
        uResolution: { value: new THREE.Vector2(simW, simH) },
        uPointer: { value: new THREE.Vector2(-1, -1) },
        uPointerPrev: { value: new THREE.Vector2(-1, -1) },
        uBurstPos: { value: new THREE.Vector2(-1, -1) },
        uBurstDye: { value: 0 },
        uBurstParams: { value: burstParams },
        uTime: { value: 0 },
        uDt: { value: 0.016 },
        uActivity: { value: 0 },
        uAudio: { value: 0 },
      },
      depthTest: false,
    });

    const displayMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: DISPLAY_FRAGMENT,
      transparent: true,
      depthTest: false,
      uniforms: {
        uDye: { value: dyeB.texture },
        uResolution: { value: new THREE.Vector2(simW, simH) },
        uIntensity: { value: intensity },
        uTime: { value: 0 },
        uAudio: { value: 0 },
      },
    });

    const quad = new THREE.Mesh(geometry, velMaterial);
    scene.add(quad);

    const pointer = new THREE.Vector2(-1, -1);
    const pointerPrev = new THREE.Vector2(-1, -1);
    const pointerTarget = new THREE.Vector2(0.5, 0.5);
    const pointerVel = new THREE.Vector2(0, 0);
    const burstPos = new THREE.Vector2(-1, -1);
    let pointerInit = false;
    let activity = 0;
    let burstDye = 0;
    let burstForce = 0;
    let lastBurstStyle = -1;

    const resize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      renderer.setSize(w, h, false);

      const scale = Math.min(simScale, maxSim / Math.max(w, h));
      simW = Math.max(2, Math.round(w * scale));
      simH = Math.max(2, Math.round(h * scale));
      velW = Math.max(2, Math.round(simW * 0.5));
      velH = Math.max(2, Math.round(simH * 0.5));

      velA.setSize(velW, velH);
      velB.setSize(velW, velH);
      dyeA.setSize(simW, simH);
      dyeB.setSize(simW, simH);
      resetBuffers();

      velMaterial.uniforms.uVelRes.value.set(velW, velH);
      dyeMaterial.uniforms.uResolution.value.set(simW, simH);
      displayMaterial.uniforms.uResolution.value.set(simW, simH);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointerTarget.set(
        event.clientX / window.innerWidth,
        1 - event.clientY / window.innerHeight,
      );
      if (!pointerInit) {
        pointer.copy(pointerTarget);
        pointerPrev.copy(pointerTarget);
        pointerInit = true;
      }
      activity = Math.min(activity + 0.65, 1);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      burstPos.set(
        event.clientX / window.innerWidth,
        1 - event.clientY / window.innerHeight,
      );

      // Pick a fresh random style (never repeating the immediate previous style),
      // random orientation, spin direction, and noise seed for every click.
      let style = Math.floor(Math.random() * 4);
      if (style === lastBurstStyle) {
        style = (style + 1 + Math.floor(Math.random() * 3)) % 4;
      }
      lastBurstStyle = style;

      const seed = Math.random() * 97 + 1;
      const angle = Math.random() * Math.PI * 2;
      const spin = Math.random() < 0.5 ? -1 : 1;
      burstParams.set(seed, angle, spin, style);

      // Short crisp injection (1-2 frames of dye, ~0.12s velocity curl) so it
      // blooms into a compact, translucent wisp rather than a heavy solid slab.
      burstDye = 1;
      burstForce = 1;

      if (isMobile) {
        mobileActiveUntil = performance.now() + 2600;
        wakeLoop();
      }
    };

    const onPointerLeave = () => {
      activity *= 0.25;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, {
      passive: true,
    });

    let raf = 0;
    let loopRunning = false;
    let mobileActiveUntil = 0;
    const start = performance.now();
    let last = start;
    const minFrameMs = isMobile ? 32 : 0;

    const wakeLoop = () => {
      if (loopRunning || document.hidden) return;
      loopRunning = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const frame = () => {
      const now = performance.now();
      if (minFrameMs > 0 && now - last < minFrameMs) {
        if (!document.hidden && loopRunning) raf = requestAnimationFrame(frame);
        return;
      }

      if (isMobile && now > mobileActiveUntil) {
        resetBuffers();
        renderer.setRenderTarget(null);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        loopRunning = false;
        return;
      }

      const dt = Math.min((now - last) / 1000, isMobile ? 0.05 : 0.033);
      last = now;
      const elapsed = (now - start) / 1000;
      const simDt = reduceMotion ? dt * 0.45 : dt;
      const audio = sampleAudioEnergy();
      const audioLevel = audio.bass * 0.7 + audio.mid * 0.3;

      pointerPrev.copy(pointer);
      const follow = 1 - Math.pow(0.0006, dt);
      pointer.lerp(pointerTarget, Math.min(follow, 0.56));

      const invDt = dt > 0.0001 ? 1 / dt : 60;
      const aspect = simW / Math.max(simH, 1);
      pointerVel.set(
        (pointer.x - pointerPrev.x) * aspect * invDt * 0.26,
        (pointer.y - pointerPrev.y) * aspect * invDt * 0.26,
      );
      activity *= Math.pow(0.02, dt);

      // Dye injects briefly (only 1-2 frames); force curls gently for ~0.12s.
      const currentBurstDye = burstDye;
      const currentBurstForce = burstForce;
      burstDye *= Math.pow(0.00001, dt);
      if (burstDye < 0.02) burstDye = 0;
      burstForce *= Math.pow(0.0002, dt);
      if (burstForce < 0.01) burstForce = 0;

      // Pass 1: Simulate velocity field with vorticity confinement.
      velMaterial.uniforms.uVel.value = velA.texture;
      velMaterial.uniforms.uDye.value = dyeA.texture;
      velMaterial.uniforms.uTime.value = elapsed;
      velMaterial.uniforms.uDt.value = simDt;
      velMaterial.uniforms.uActivity.value = pointerInit ? activity : 0;
      velMaterial.uniforms.uPointer.value.copy(pointer);
      velMaterial.uniforms.uPointerPrev.value.copy(pointerPrev);
      velMaterial.uniforms.uPointerVel.value.copy(pointerVel);
      velMaterial.uniforms.uBurstPos.value.copy(burstPos);
      velMaterial.uniforms.uBurstForce.value = currentBurstForce;
      velMaterial.uniforms.uAudio.value = audioLevel;

      quad.material = velMaterial;
      renderer.setRenderTarget(velB);
      renderer.render(scene, camera);

      // Pass 2: Advect and sculpt smoke density.
      dyeMaterial.uniforms.uPrev.value = dyeA.texture;
      dyeMaterial.uniforms.uVel.value = velB.texture;
      dyeMaterial.uniforms.uTime.value = elapsed;
      dyeMaterial.uniforms.uDt.value = simDt;
      dyeMaterial.uniforms.uActivity.value = pointerInit ? activity : 0;
      dyeMaterial.uniforms.uPointer.value.copy(pointer);
      dyeMaterial.uniforms.uPointerPrev.value.copy(pointerPrev);
      dyeMaterial.uniforms.uBurstPos.value.copy(burstPos);
      dyeMaterial.uniforms.uBurstDye.value = currentBurstDye;
      dyeMaterial.uniforms.uAudio.value = audioLevel;

      quad.material = dyeMaterial;
      renderer.setRenderTarget(dyeB);
      renderer.render(scene, camera);

      // Pass 3: Render 3D moonlit smoke to screen.
      displayMaterial.uniforms.uDye.value = dyeB.texture;
      displayMaterial.uniforms.uTime.value = elapsed;
      displayMaterial.uniforms.uAudio.value = audioLevel;

      quad.material = displayMaterial;
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);

      const tmpVel = velA;
      velA = velB;
      velB = tmpVel;
      const tmpDye = dyeA;
      dyeA = dyeB;
      dyeB = tmpDye;

      if (!document.hidden && loopRunning) raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      loopRunning = false;
      if (!document.hidden && (!isMobile || performance.now() < mobileActiveUntil)) {
        wakeLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!isMobile) wakeLoop();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      geometry.dispose();
      velMaterial.dispose();
      dyeMaterial.dispose();
      displayMaterial.dispose();
      velA.dispose();
      velB.dispose();
      dyeA.dispose();
      dyeB.dispose();
      renderer.dispose();
    };
  }, [quality]);

  return <canvas ref={canvasRef} className="ink-fluid" aria-hidden="true" />;
}
