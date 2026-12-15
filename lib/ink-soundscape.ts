'use client';

import { attachAnalyserNode, setAudioPlaying } from './audio-reactive';

export type SoundScene = 'profile' | 'journey' | 'skills' | 'projects';

type SceneMix = {
  wind: number;
  windFreq: number;
  breath: number;
  water: number;
  waterFreq: number;
  ensemble: number;
};

// Gently sculpted acoustic mix per chapter — seamless mountain breeze, nocturnal lake,
// whisper-soft sub-air warmth, and an organic Tu Tiên silk-string & bamboo Xiao ensemble.
const SCENE_MIXES: Record<SoundScene, SceneMix> = {
  profile: {
    wind: 0.14,
    windFreq: 275,
    breath: 0.09,
    water: 0.2, // Calm nocturnal ink lake
    waterFreq: 860,
    ensemble: 1.0,
  },
  journey: {
    wind: 0.16,
    windFreq: 330,
    breath: 0.07,
    water: 0.09,
    waterFreq: 940,
    ensemble: 1.08,
  },
  skills: {
    wind: 0.11,
    windFreq: 245,
    breath: 0.055, // Quiet nocturnal bamboo study
    water: 0.06,
    waterFreq: 800,
    ensemble: 0.94,
  },
  projects: {
    wind: 0.14,
    windFreq: 300,
    breath: 0.08,
    water: 0.21, // Nocturnal coastal water & mist resonance
    waterFreq: 900,
    ensemble: 1.02,
  },
};

// E Vũ Điệu (E Minor Pentatonic: E, G, A, B, D) — the timeless misty, noble,
// ethereal tonal palette of classic Tu Tiên / Cổ Phong instrumental soundtracks.
// All frequencies sit in the warm velvet register (110 Hz – 587 Hz, zero shrill highs).
const P = {
  A2: 110.0,
  B2: 123.47,
  D3: 146.83,
  E3: 164.81,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
} as const;

type EnsembleEvent =
  | {
      kind: 'string';
      offsetMs: number;
      freq: number;
      vol: number;
      pan: number;
      warmth?: number;
      slideFromRatio?: number;
      vibrato?: boolean;
    }
  | {
      kind: 'xiao';
      offsetMs: number;
      freq: number;
      vol: number;
      durationSec: number;
      pan: number;
    };

// 4-movement serene Tu Tiên instrumental arrangement ("Vân Sơn Tiên Khúc"):
// rolling silk-string Guzheng/Guqin chords interleaved with breathy bamboo Xiao phrases.
const TUTIEN_MOVEMENTS: ReadonlyArray<ReadonlyArray<EnsembleEvent>> = [
  // Movement 1 — Sơ Nhập Tiên Sơn (Entering the Misty Peaks)
  [
    // Rolling silk arpeggio opening (E3 -> B3 -> E4 -> G4)
    { kind: 'string', offsetMs: 0, freq: P.E3, vol: 0.115, pan: -0.26, warmth: 0.68 },
    { kind: 'string', offsetMs: 115, freq: P.B3, vol: 0.095, pan: -0.1, warmth: 0.66 },
    { kind: 'string', offsetMs: 235, freq: P.E4, vol: 0.095, pan: 0.08, warmth: 0.64 },
    { kind: 'string', offsetMs: 365, freq: P.G4, vol: 0.088, pan: 0.24, warmth: 0.64 },
    // Breathy distant bamboo Xiao blooms over the ringing silk chord
    { kind: 'xiao', offsetMs: 1450, freq: P.B4, vol: 0.072, durationSec: 3.4, pan: 0.22 },
    { kind: 'string', offsetMs: 2450, freq: P.A3, vol: 0.088, pan: -0.18, warmth: 0.68 },
    { kind: 'string', offsetMs: 3550, freq: P.E4, vol: 0.086, pan: 0.1, warmth: 0.65 },
    // Xiao replies softly downward while Guqin slides gently up into D4 -> E4
    { kind: 'xiao', offsetMs: 4950, freq: P.A4, vol: 0.074, durationSec: 3.1, pan: 0.18 },
    { kind: 'string', offsetMs: 5200, freq: P.D4, vol: 0.092, pan: -0.06, warmth: 0.66, slideFromRatio: 0.9, vibrato: true },
    { kind: 'string', offsetMs: 6600, freq: P.E4, vol: 0.088, pan: 0.12, warmth: 0.66 },
    // Warm settling cadence
    { kind: 'string', offsetMs: 8050, freq: P.B2, vol: 0.115, pan: -0.24, warmth: 0.72 },
    { kind: 'string', offsetMs: 8220, freq: P.G4, vol: 0.082, pan: 0.2, warmth: 0.66 },
    { kind: 'xiao', offsetMs: 8350, freq: P.E4, vol: 0.078, durationSec: 3.4, pan: -0.14 },
    { kind: 'string', offsetMs: 9700, freq: P.E4, vol: 0.085, pan: 0.02, warmth: 0.68 },
  ],

  // Movement 2 — Vân Hải Du Du (Drifting Above the Sea of Clouds)
  [
    // Warm A-suspended silk roll (A2 -> E3 -> A3 -> B3 -> E4)
    { kind: 'string', offsetMs: 0, freq: P.A2, vol: 0.118, pan: -0.26, warmth: 0.72 },
    { kind: 'string', offsetMs: 120, freq: P.E3, vol: 0.098, pan: -0.14, warmth: 0.68 },
    { kind: 'string', offsetMs: 245, freq: P.A3, vol: 0.092, pan: 0.0, warmth: 0.66 },
    { kind: 'string', offsetMs: 375, freq: P.B3, vol: 0.088, pan: 0.14, warmth: 0.66 },
    { kind: 'string', offsetMs: 510, freq: P.E4, vol: 0.088, pan: 0.24, warmth: 0.64 },
    // Expressive silk-string singing line
    { kind: 'string', offsetMs: 1950, freq: P.G4, vol: 0.092, pan: 0.14, warmth: 0.64, slideFromRatio: 0.89, vibrato: true },
    { kind: 'string', offsetMs: 3350, freq: P.A4, vol: 0.084, pan: 0.22, warmth: 0.65 },
    { kind: 'xiao', offsetMs: 3650, freq: P.B4, vol: 0.07, durationSec: 3.6, pan: -0.22 },
    { kind: 'string', offsetMs: 4650, freq: P.G4, vol: 0.086, pan: 0.04, warmth: 0.66 },
    { kind: 'string', offsetMs: 5900, freq: P.E4, vol: 0.088, pan: -0.12, warmth: 0.66 },
    // Open D mountain fifth roll + warm Xiao exhale
    { kind: 'string', offsetMs: 7350, freq: P.D3, vol: 0.112, pan: -0.22, warmth: 0.7 },
    { kind: 'string', offsetMs: 7485, freq: P.A3, vol: 0.092, pan: -0.04, warmth: 0.68 },
    { kind: 'string', offsetMs: 7625, freq: P.D4, vol: 0.09, pan: 0.16, warmth: 0.66 },
    { kind: 'xiao', offsetMs: 8550, freq: P.G4, vol: 0.076, durationSec: 3.4, pan: 0.16 },
    { kind: 'string', offsetMs: 9200, freq: P.B3, vol: 0.086, pan: -0.1, warmth: 0.68 },
    { kind: 'string', offsetMs: 10450, freq: P.E4, vol: 0.088, pan: 0.06, warmth: 0.68 },
  ],

  // Movement 3 — Trúc Lâm Ngộ Đạo (Meditation in the Bamboo Grove)
  [
    // Contemplative sparse rising silk line
    { kind: 'string', offsetMs: 0, freq: P.E3, vol: 0.115, pan: 0.22, warmth: 0.7 },
    { kind: 'string', offsetMs: 1180, freq: P.G3, vol: 0.096, pan: 0.08, warmth: 0.68 },
    { kind: 'string', offsetMs: 2350, freq: P.B3, vol: 0.092, pan: -0.08, warmth: 0.66 },
    { kind: 'xiao', offsetMs: 2500, freq: P.G4, vol: 0.076, durationSec: 3.0, pan: -0.2 },
    { kind: 'string', offsetMs: 3650, freq: P.D4, vol: 0.092, pan: -0.2, warmth: 0.65, slideFromRatio: 0.9, vibrato: true },
    // Xiao climbs gently to A4 while strings weave quietly below
    { kind: 'string', offsetMs: 5300, freq: P.A3, vol: 0.092, pan: 0.12, warmth: 0.68 },
    { kind: 'xiao', offsetMs: 5650, freq: P.A4, vol: 0.074, durationSec: 3.3, pan: 0.18 },
    { kind: 'string', offsetMs: 6600, freq: P.E4, vol: 0.088, pan: -0.04, warmth: 0.66 },
    { kind: 'string', offsetMs: 7850, freq: P.D4, vol: 0.086, pan: -0.16, warmth: 0.66, slideFromRatio: 1.07 },
    // Gentle rolled E-fifth close
    { kind: 'string', offsetMs: 9150, freq: P.E3, vol: 0.112, pan: -0.2, warmth: 0.7 },
    { kind: 'string', offsetMs: 9290, freq: P.B3, vol: 0.092, pan: 0.0, warmth: 0.68 },
    { kind: 'string', offsetMs: 9435, freq: P.E4, vol: 0.09, pan: 0.2, warmth: 0.66 },
  ],

  // Movement 4 — Hồ Nguyệt Thanh Tâm (Moonlit Lake Serenity)
  [
    // Deep nocturnal silk arpeggio (B2 -> E3 -> G3 -> B3)
    { kind: 'string', offsetMs: 0, freq: P.B2, vol: 0.118, pan: -0.24, warmth: 0.72 },
    { kind: 'string', offsetMs: 125, freq: P.E3, vol: 0.1, pan: -0.1, warmth: 0.7 },
    { kind: 'string', offsetMs: 255, freq: P.G3, vol: 0.094, pan: 0.06, warmth: 0.68 },
    { kind: 'string', offsetMs: 390, freq: P.B3, vol: 0.09, pan: 0.22, warmth: 0.66 },
    // Warm low-register bamboo Xiao meditation
    { kind: 'xiao', offsetMs: 1750, freq: P.E4, vol: 0.08, durationSec: 3.4, pan: 0.16 },
    { kind: 'string', offsetMs: 3450, freq: P.D4, vol: 0.09, pan: -0.12, warmth: 0.66 },
    { kind: 'string', offsetMs: 4750, freq: P.B3, vol: 0.09, pan: 0.04, warmth: 0.68 },
    // Xiao rises softly to G4, then resolves home to E4
    { kind: 'xiao', offsetMs: 5500, freq: P.G4, vol: 0.076, durationSec: 3.3, pan: -0.18 },
    { kind: 'string', offsetMs: 6050, freq: P.A3, vol: 0.092, pan: 0.16, warmth: 0.68, slideFromRatio: 0.92, vibrato: true },
    { kind: 'string', offsetMs: 7700, freq: P.E3, vol: 0.112, pan: -0.22, warmth: 0.72 },
    { kind: 'string', offsetMs: 8950, freq: P.B3, vol: 0.09, pan: 0.08, warmth: 0.68 },
    { kind: 'xiao', offsetMs: 9100, freq: P.E4, vol: 0.078, durationSec: 3.4, pan: 0.06 },
    { kind: 'string', offsetMs: 10250, freq: P.G3, vol: 0.09, pan: -0.06, warmth: 0.7 },
    { kind: 'string', offsetMs: 11450, freq: P.E3, vol: 0.105, pan: 0.0, warmth: 0.72 },
  ],
];

const MASTER_VOLUME = 0.62;

// Build a seamless, constant-power (equal-power overlap-add) stereo noise loop
// with DC blocking so wind & water beds flow endlessly without any dip or click.
function createNoiseBuffer(
  ctx: AudioContext,
  kind: 'pink' | 'brown',
  seconds = 6.0,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const fade = Math.floor(ctx.sampleRate * 0.65);
  const total = length + fade;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  const raw = new Float32Array(total);
  const dcAlpha = 0.9965;

  for (let ch = 0; ch < 2; ch += 1) {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lastBrown = 0;
    let dcPrevIn = 0;
    let dcPrevOut = 0;

    for (let i = 0; i < total; i += 1) {
      const white = Math.random() * 2 - 1;
      if (kind === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      } else {
        lastBrown = (lastBrown + 0.02 * white) / 1.02;
        const sample = lastBrown * 1.65;
        dcPrevOut = sample - dcPrevIn + dcAlpha * dcPrevOut;
        dcPrevIn = sample;
        raw[i] = dcPrevOut;
      }
    }

    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      data[i] = raw[i];
    }

    // Equal-power overlap-add: sin^2 + cos^2 = 1 -> zero RMS dip, zero seam click.
    for (let i = 0; i < fade; i += 1) {
      const theta = (i / fade) * (Math.PI * 0.5);
      data[i] = raw[i] * Math.sin(theta) + raw[length + i] * Math.cos(theta);
    }
  }

  return buffer;
}

// Fast (<3ms) warm misty mountain-valley stereo impulse response (gentle highs).
function createValleyImpulse(ctx: AudioContext): AudioBuffer {
  const duration = 2.35;
  const length = Math.floor(ctx.sampleRate * duration);
  const preDelay = Math.floor(ctx.sampleRate * 0.022);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const out = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = preDelay; i < length; i += 1) {
      const progress = (i - preDelay) / (length - preDelay);
      const decay = Math.pow(1 - progress, 2.45);
      const white = Math.random() * 2 - 1;
      const damp = 0.1 + (1 - progress) * 0.24;
      lp += (white - lp) * damp;
      out[i] = lp * decay * 0.64;
    }
  }
  return impulse;
}

// Physical Karplus-Strong wooden silk-string model (Guqin / soft Guzheng flesh-pluck).
// Produces organic, velvety woody resonance instead of sharp digital oscillators.
function synthesizeSilkStringBuffer(
  ctx: AudioContext,
  freq: number,
  warmth = 0.66,
): AudioBuffer {
  const sr = ctx.sampleRate;
  // Deeper strings ring slightly longer, upper strings decay gracefully.
  const durationSec = freq < 200 ? 4.4 : freq < 350 ? 3.8 : 3.2;
  const length = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(1, length, sr);
  const out = buffer.getChannelData(0);

  const damp = 0.44 + warmth * 0.14; // ~0.53 silky string damping
  const exactPeriod = sr / freq - damp;
  const period = Math.max(24, Math.floor(exactPeriod));
  const frac = exactPeriod - period;
  const apCoeff = (1 - frac) / (1 + frac);

  // 1. Warm flesh-pluck excitation: triple-smoothed noise + soft fundamental seed.
  const delayLine = new Float32Array(period);
  let lp1 = 0;
  let lp2 = 0;
  let lp3 = 0;
  const excAlpha = Math.max(0.055, Math.min(0.24, (1 - warmth) * 0.32 + 0.055));

  for (let i = 0; i < period; i += 1) {
    const windowEnv = Math.sin((Math.PI * i) / period);
    const white = (Math.random() * 2 - 1) * (0.62 + 0.38 * windowEnv);
    lp1 += (white - lp1) * excAlpha;
    lp2 += (lp1 - lp2) * excAlpha;
    lp3 += (lp2 - lp3) * excAlpha;
    const fundamental = Math.sin((2 * Math.PI * i) / period) * 0.34;
    delayLine[i] = lp3 * 2.1 + fundamental;
  }

  // Zero-mean excitation so the waveguide never drifts off DC.
  let mean = 0;
  for (let i = 0; i < period; i += 1) mean += delayLine[i];
  mean /= period;
  for (let i = 0; i < period; i += 1) delayLine[i] -= mean;

  // 2. Waveguide feedback loop + Thiran 1st-order allpass fractional tuning + woody body filter.
  const targetDecay = Math.pow(0.0022, 1 / (freq * (durationSec * 0.86)));
  const loopGain = Math.min(0.9988, Math.max(0.988, targetDecay));

  let idx = 0;
  let prevSample = delayLine[period - 1];
  let apPrevIn = 0;
  let apPrevOut = 0;

  // Warm paulownia soundboard low-pass (cuts any crispness >1250Hz for silk warmth).
  const bodyCutoff = Math.min(1250, Math.max(460, freq * 3.1));
  const bodyAlpha = Math.min(0.42, (2 * Math.PI * bodyCutoff) / sr);
  let bodyLp = 0;

  const attackSamples = Math.floor(sr * 0.016); // Soft fingertip release, zero click
  const tailSamples = Math.floor(sr * 0.14);
  let peak = 0.0001;

  for (let i = 0; i < length; i += 1) {
    const cur = delayLine[idx];
    const damped = ((1 - damp) * cur + damp * prevSample) * loopGain;
    prevSample = cur;

    const apOut = apCoeff * (damped - apPrevOut) + apPrevIn;
    apPrevIn = damped;
    apPrevOut = apOut;
    delayLine[idx] = apOut;

    idx += 1;
    if (idx >= period) idx = 0;

    // Gentle wooden body smoothing
    bodyLp += (apOut - bodyLp) * bodyAlpha;
    let sample = bodyLp;

    if (i < attackSamples) {
      const a = i / attackSamples;
      sample *= a * a;
    } else if (i > length - tailSamples) {
      const r = (length - i) / tailSamples;
      sample *= r * r;
    }

    out[i] = sample;
    const abs = Math.abs(sample);
    if (abs > peak) peak = abs;
  }

  // Normalize smoothly to a warm consistent acoustic reference.
  const norm = 0.82 / peak;
  for (let i = 0; i < length; i += 1) {
    out[i] *= norm;
  }

  return buffer;
}

// Smooth bell envelope (zero ramp kink at peak or tail) for weightless mist transitions.
function createSmoothBellCurve(peak: number, steps = 64, power = 1.65) {
  const curve = new Float32Array(steps);
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const val = peak * Math.pow(Math.sin(Math.PI * t), power);
    curve[i] = Math.max(0.0001, val);
  }
  return curve;
}

// Asymmetric human-breath envelope for bamboo Xiao (gentle inhale bloom -> sustained warmth -> misty exhale).
function createBreathCurve(peak: number, steps = 64) {
  const curve = new Float32Array(steps);
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    let shape: number;
    if (t < 0.28) {
      // Smooth S-curve inhale bloom
      const u = t / 0.28;
      shape = Math.sin(u * Math.PI * 0.5);
      shape = shape * shape;
    } else if (t < 0.62) {
      // Natural gentle breath swell
      const u = (t - 0.28) / 0.34;
      shape = 1 - 0.08 * Math.sin(u * Math.PI);
    } else {
      // Long silky exhale into mist
      const u = (t - 0.62) / 0.38;
      shape = Math.pow(Math.cos(u * Math.PI * 0.5), 1.85);
    }
    curve[i] = Math.max(0.0001, peak * shape);
  }
  return curve;
}

class InkSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private stringCache = new Map<string, AudioBuffer>();

  private windGain: GainNode | null = null;
  private windFilterA: BiquadFilterNode | null = null;
  private windFilterB: BiquadFilterNode | null = null;
  private breathGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;

  private enabled = false;
  private scene: SoundScene = 'profile';
  private dropletTimer: number | null = null;
  private phraseTimers: number[] = [];
  private movementIndex = 0;
  private lastDropMs = 0;
  private lastMilestoneMs = 0;
  private lastTapMs = 0;
  private visibilityBound = false;

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Velvety acoustic ceiling (cuts harshness >3.2kHz) -> warm gentle glue -> master -> analyser.
      const toneLp = ctx.createBiquadFilter();
      toneLp.type = 'lowpass';
      toneLp.frequency.value = 3200;
      toneLp.Q.value = 0.52;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 20;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.018;
      compressor.release.value = 0.22;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;

      const dryBus = ctx.createGain();
      dryBus.gain.value = 0.76;

      const convolver = ctx.createConvolver();
      convolver.buffer = createValleyImpulse(ctx);

      const wetBus = ctx.createGain();
      wetBus.gain.value = 0.54;

      dryBus.connect(toneLp);
      wetBus.connect(convolver);
      convolver.connect(toneLp);
      toneLp.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      this.masterGain = masterGain;
      this.dryBus = dryBus;
      this.wetBus = wetBus;
      attachAnalyserNode(ctx, analyser);

      this.pinkBuffer = createNoiseBuffer(ctx, 'pink', 6.0);
      this.brownBuffer = createNoiseBuffer(ctx, 'brown', 6.0);

      // Pre-warm the 4 opening silk strings so the opening arpeggio fires in <0.1ms.
      for (const f of [P.E3, P.B3, P.E4, P.G4]) {
        this.getSilkStringBuffer(f, 0.66);
      }

      this.buildAmbientBeds(ctx);
      this.bindVisibility();
      return ctx;
    } catch {
      return null;
    }
  }

  private getSilkStringBuffer(freq: number, warmth = 0.66): AudioBuffer | null {
    if (!this.ctx) return null;
    const key = `${Math.round(freq * 10)}:${Math.round(warmth * 20)}`;
    const cached = this.stringCache.get(key);
    if (cached) return cached;
    const created = synthesizeSilkStringBuffer(this.ctx, freq, warmth);
    this.stringCache.set(key, created);
    return created;
  }

  private buildAmbientBeds(ctx: AudioContext): void {
    if (!this.brownBuffer || !this.pinkBuffer || !this.dryBus || !this.wetBus) {
      return;
    }

    // 1. Continuous silky mountain breeze — two staggered, detuned, low-Q beds.
    const windGain = ctx.createGain();
    windGain.gain.value = SCENE_MIXES[this.scene].wind;
    windGain.connect(this.dryBus);
    windGain.connect(this.wetBus);
    this.windGain = windGain;

    const windSrcA = ctx.createBufferSource();
    windSrcA.buffer = this.brownBuffer;
    windSrcA.loop = true;

    const windFilterA = ctx.createBiquadFilter();
    windFilterA.type = 'bandpass';
    windFilterA.frequency.value = SCENE_MIXES[this.scene].windFreq;
    windFilterA.Q.value = 0.65;

    const windLfoA = ctx.createOscillator();
    windLfoA.type = 'sine';
    windLfoA.frequency.value = 0.041;
    const windLfoGainA = ctx.createGain();
    windLfoGainA.gain.value = 26;
    windLfoA.connect(windLfoGainA);
    windLfoGainA.connect(windFilterA.frequency);

    const windSubA = ctx.createGain();
    windSubA.gain.value = 0.85;
    windSrcA.connect(windFilterA);
    windFilterA.connect(windSubA);
    windSubA.connect(windGain);
    windSrcA.start(0, 0);
    windLfoA.start();
    this.windFilterA = windFilterA;

    const windSrcB = ctx.createBufferSource();
    windSrcB.buffer = this.pinkBuffer;
    windSrcB.loop = true;
    windSrcB.playbackRate.value = 0.86;

    const windFilterB = ctx.createBiquadFilter();
    windFilterB.type = 'bandpass';
    windFilterB.frequency.value = SCENE_MIXES[this.scene].windFreq * 1.48;
    windFilterB.Q.value = 0.72;

    const windLfoB = ctx.createOscillator();
    windLfoB.type = 'sine';
    windLfoB.frequency.value = 0.029;
    const windLfoGainB = ctx.createGain();
    windLfoGainB.gain.value = 32;
    windLfoB.connect(windLfoGainB);
    windLfoGainB.connect(windFilterB.frequency);

    const windSubB = ctx.createGain();
    windSubB.gain.value = 0.34;
    windSrcB.connect(windFilterB);
    windFilterB.connect(windSubB);
    windSubB.connect(windGain);
    windSrcB.start(0, 2.7);
    windLfoB.start();
    this.windFilterB = windFilterB;

    // 2. Subtle deep night-air warmth (pure filtered brown noise <=105 Hz, zero buzz).
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this.brownBuffer;
    breathSrc.loop = true;
    breathSrc.playbackRate.value = 0.74;

    const breathLp = ctx.createBiquadFilter();
    breathLp.type = 'lowpass';
    breathLp.frequency.value = 105;
    breathLp.Q.value = 0.6;

    const breathSwellGain = ctx.createGain();
    breathSwellGain.gain.value = 0.84;

    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.052;
    const breathLfoAmt = ctx.createGain();
    breathLfoAmt.gain.value = 0.14;
    breathLfo.connect(breathLfoAmt);
    breathLfoAmt.connect(breathSwellGain.gain);

    const breathGain = ctx.createGain();
    breathGain.gain.value = SCENE_MIXES[this.scene].breath;

    breathSrc.connect(breathLp);
    breathLp.connect(breathSwellGain);
    breathSwellGain.connect(breathGain);
    breathGain.connect(this.dryBus);
    breathSrc.start(0, 1.4);
    breathLfo.start();
    this.breathGain = breathGain;

    // 3. Nocturnal lake / gentle stream shimmer (seamless 6s pink noise + slow wave sway).
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = this.pinkBuffer;
    waterSrc.loop = true;

    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = SCENE_MIXES[this.scene].waterFreq;
    waterFilter.Q.value = 1.45;

    const waterLfo = ctx.createOscillator();
    waterLfo.type = 'sine';
    waterLfo.frequency.value = 0.13;
    const waterLfoAmt = ctx.createGain();
    waterLfoAmt.gain.value = 150;
    waterLfo.connect(waterLfoAmt);
    waterLfoAmt.connect(waterFilter.frequency);

    const waterGain = ctx.createGain();
    waterGain.gain.value = SCENE_MIXES[this.scene].water;

    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(this.dryBus);
    waterGain.connect(this.wetBus);
    waterSrc.start(0, 0.8);
    waterLfo.start();
    this.waterFilter = waterFilter;
    this.waterGain = waterGain;
  }

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx || !this.masterGain || !this.enabled) return;
      const now = this.ctx.currentTime;
      if (document.hidden) {
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
        this.stopAmbientSchedulers();
      } else {
        void this.ctx.resume().catch(() => undefined);
        this.masterGain.gain.setTargetAtTime(MASTER_VOLUME, now, 0.22);
        this.startAmbientSchedulers();
      }
    });
  }

  private applySceneMix(): void {
    if (!this.ctx) return;
    const mix = SCENE_MIXES[this.scene];
    const now = this.ctx.currentTime;
    const tc = 0.55;
    this.windGain?.gain.setTargetAtTime(mix.wind, now, tc);
    this.windFilterA?.frequency.setTargetAtTime(mix.windFreq, now, tc);
    this.windFilterB?.frequency.setTargetAtTime(mix.windFreq * 1.48, now, tc);
    this.breathGain?.gain.setTargetAtTime(mix.breath, now, tc);
    this.waterGain?.gain.setTargetAtTime(mix.water, now, tc);
    this.waterFilter?.frequency.setTargetAtTime(mix.waterFreq, now, tc);
  }

  private startAmbientSchedulers(): void {
    this.stopAmbientSchedulers();
    if (!this.enabled || typeof window === 'undefined') return;

    // A) Organic Tu Tiên instrumental cycle (silk strings + breathy bamboo Xiao).
    const scheduleMovement = (initialDelayMs: number) => {
      const startTimer = window.setTimeout(() => {
        if (!this.enabled || document.hidden) return;
        this.phraseTimers = [];
        const movement =
          TUTIEN_MOVEMENTS[this.movementIndex % TUTIEN_MOVEMENTS.length];
        this.movementIndex = (this.movementIndex + 1) % TUTIEN_MOVEMENTS.length;

        let maxEndMs = 0;
        for (const ev of movement) {
          // Subtle human rubato (±35ms) except tightly rolled opening chords.
          const isRoll = ev.offsetMs < 600 || (ev.offsetMs >= 7300 && ev.offsetMs <= 7700) || (ev.offsetMs >= 9100 && ev.offsetMs <= 9500);
          const jitter = isRoll ? 0 : Math.round((Math.random() - 0.5) * 70);
          const delayMs = Math.max(0, ev.offsetMs + jitter);
          const evEnd =
            delayMs + (ev.kind === 'xiao' ? ev.durationSec * 1000 : 1200);
          if (evEnd > maxEndMs) maxEndMs = evEnd;

          const timer = window.setTimeout(() => {
            if (!this.enabled || document.hidden) return;
            const scale = SCENE_MIXES[this.scene].ensemble;
            if (ev.kind === 'string') {
              this.playSilkString(ev.freq, ev.vol * scale, {
                pan: ev.pan,
                warmth: ev.warmth ?? 0.66,
                slideFromRatio: ev.slideFromRatio,
                vibrato: ev.vibrato,
                dryLevel: 0.54,
                wetLevel: 0.96,
              });
            } else {
              this.playXiaoNote(ev.freq, ev.vol * scale, ev.durationSec, ev.pan);
            }
          }, delayMs);
          this.phraseTimers.push(timer);
        }

        // Poetic breath between movements (2.4s – 3.8s) so the melody stays flowing yet serene.
        const nextDelayMs = maxEndMs + 2400 + Math.random() * 1400;
        scheduleMovement(nextDelayMs);
      }, initialDelayMs);

      this.phraseTimers.push(startTimer);
    };

    // Start the first gentle Tu Tiên silk arpeggio right after unlock.
    scheduleMovement(750);

    // B) Occasional distant nocturnal lake water droplets on water-rich chapters.
    const scheduleDroplet = () => {
      const delay = 5200 + Math.random() * 6200;
      this.dropletTimer = window.setTimeout(() => {
        if (!this.enabled || document.hidden) return;
        if (this.scene === 'profile' || this.scene === 'projects') {
          this.playWaterDrop(0.15 + Math.random() * 0.7, 0.34);
        }
        scheduleDroplet();
      }, delay);
    };
    scheduleDroplet();
  }

  private stopAmbientSchedulers(): void {
    if (typeof window === 'undefined') return;
    if (this.dropletTimer !== null) {
      window.clearTimeout(this.dropletTimer);
      this.dropletTimer = null;
    }
    for (const timer of this.phraseTimers) {
      window.clearTimeout(timer);
    }
    this.phraseTimers = [];
  }

  private connectPanned(
    node: AudioNode,
    pan: number,
    dryLevel: number,
    wetLevel: number,
  ): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    let out: AudioNode = node;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      node.connect(panner);
      out = panner;
    }
    if (dryLevel > 0) {
      const dg = this.ctx.createGain();
      dg.gain.value = dryLevel;
      out.connect(dg);
      dg.connect(this.dryBus);
    }
    if (wetLevel > 0) {
      const wg = this.ctx.createGain();
      wg.gain.value = wetLevel;
      out.connect(wg);
      wg.connect(this.wetBus);
    }
  }

  // Play an organic Karplus-Strong wooden silk string (Guqin / soft Guzheng),
  // supporting expressive finger pitch-glides (huá yīn) & warm slow vibrato (yín).
  private playSilkString(
    freq: number,
    volume: number,
    options?: {
      pan?: number;
      delaySec?: number;
      warmth?: number;
      slideFromRatio?: number;
      vibrato?: boolean;
      dryLevel?: number;
      wetLevel?: number;
    },
  ): void {
    if (!this.ctx || !this.enabled) return;
    const buffer = this.getSilkStringBuffer(freq, options?.warmth ?? 0.66);
    if (!buffer) return;

    const ctx = this.ctx;
    const t0 = ctx.currentTime + (options?.delaySec ?? 0);
    const pan = options?.pan ?? 0;
    const dryLevel = options?.dryLevel ?? 0.58;
    const wetLevel = options?.wetLevel ?? 0.94;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Slight organic micro-detune (±0.18%) so consecutive notes feel alive, not robotic.
    const humanTune = 1 + (Math.random() - 0.5) * 0.0036;
    if (options?.slideFromRatio) {
      src.playbackRate.setValueAtTime(options.slideFromRatio * humanTune, t0);
      src.playbackRate.exponentialRampToValueAtTime(humanTune, t0 + 0.24);
    } else {
      src.playbackRate.setValueAtTime(humanTune, t0);
    }

    if (options?.vibrato) {
      const vib = ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.value = 3.9;
      const vibAmt = ctx.createGain();
      vibAmt.gain.setValueAtTime(0.0001, t0);
      vibAmt.gain.linearRampToValueAtTime(0.0001, t0 + 0.32);
      vibAmt.gain.linearRampToValueAtTime(0.0048, t0 + 0.85);
      vibAmt.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
      vib.connect(vibAmt);
      vibAmt.connect(src.playbackRate);
      vib.start(t0);
      vib.stop(t0 + 2.6);
    }

    // Gentle paulownia wooden warmth EQ (soft presence dip on harsh mids, warm body glow).
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = Math.min(1480, Math.max(620, freq * 3.4));
    bodyFilter.Q.value = 0.55;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    src.connect(bodyFilter);
    bodyFilter.connect(gain);
    this.connectPanned(gain, pan, dryLevel, wetLevel);
    src.start(t0);
  }

  // Play a warm, breathy nocturnal bamboo Xiao (Tiêu Trúc) flute note:
  // hollow wooden bore + resonant air-edge breath noise + slow human inhale/exhale.
  private playXiaoNote(
    freq: number,
    volume: number,
    durationSec: number,
    pan = 0,
  ): void {
    if (!this.ctx || !this.enabled || !this.pinkBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    // 1. Hollow wooden bore oscillators (pure warm low-passed tone, zero digital buzz).
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    // Natural bamboo flute embouchure scoop up into pitch
    osc1.frequency.setValueAtTime(freq * 0.978, t0);
    osc1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.28);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2 * 0.978, t0);
    osc2.frequency.exponentialRampToValueAtTime(freq * 2, t0 + 0.28);

    // Gentle human breath vibrato (±9 cents) locked across both harmonics.
    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 4.35;
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0.0001, t0);
    vibDepth.gain.linearRampToValueAtTime(0.0001, t0 + 0.55);
    vibDepth.gain.linearRampToValueAtTime(9, t0 + 1.3);
    vibDepth.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
    vib.connect(vibDepth);
    vibDepth.connect(osc1.detune);
    vibDepth.connect(osc2.detune);

    const g1 = ctx.createGain();
    g1.gain.value = 0.88;
    const g2 = ctx.createGain();
    g2.gain.value = 0.11;

    // 2. Breathy bamboo air-column noise (makes the flute sound genuinely wooden & alive).
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.pinkBuffer;
    airSrc.loop = true;

    const airRes = ctx.createBiquadFilter();
    airRes.type = 'bandpass';
    airRes.frequency.value = freq;
    airRes.Q.value = 7.5;
    const airResGain = ctx.createGain();
    airResGain.gain.value = 0.52;

    const lipChiff = ctx.createBiquadFilter();
    lipChiff.type = 'bandpass';
    lipChiff.frequency.value = Math.min(1350, freq * 2.15);
    lipChiff.Q.value = 2.1;
    const lipGain = ctx.createGain();
    lipGain.gain.value = 0.16;

    // Warm bamboo bore lowpass ceiling (silky, zero piercing shrillness).
    const boreLp = ctx.createBiquadFilter();
    boreLp.type = 'lowpass';
    boreLp.frequency.value = Math.min(1200, freq * 2.4);
    boreLp.Q.value = 0.58;

    const envGain = ctx.createGain();
    envGain.gain.value = 0.0001;
    envGain.gain.setValueCurveAtTime(
      createBreathCurve(volume, 64),
      t0 + 0.01,
      durationSec,
    );

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(boreLp);
    g2.connect(boreLp);

    airSrc.connect(airRes);
    airRes.connect(airResGain);
    airResGain.connect(boreLp);

    airSrc.connect(lipChiff);
    lipChiff.connect(lipGain);
    lipGain.connect(boreLp);

    boreLp.connect(envGain);
    // Distant misty placement: lush valley reverb + gentle dry warmth.
    this.connectPanned(envGain, pan, 0.34, 1.0);

    osc1.start(t0);
    osc2.start(t0);
    vib.start(t0);
    airSrc.start(t0, Math.random() * 4.5);

    const stopAt = t0 + durationSec + 0.08;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    vib.stop(stopAt);
    airSrc.stop(stopAt);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  // Pre-build the zero-byte audio graph eagerly (stays silent while suspended) so
  // the very first click/tap unlocks audio in <1ms with zero main-thread hitch.
  public warmUp(): boolean {
    const ctx = this.ensureGraph();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'running' && !this.enabled) {
      this.enabled = true;
      setAudioPlaying(true);
      this.applySceneMix();
      this.masterGain.gain.setTargetAtTime(MASTER_VOLUME, ctx.currentTime, 0.18);
      this.startAmbientSchedulers();
      return true;
    }
    return this.enabled;
  }

  public async enable(): Promise<boolean> {
    const ctx = this.ensureGraph();
    if (!ctx || !this.masterGain) return false;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;
      this.enabled = true;
      setAudioPlaying(true);
      this.applySceneMix();
      this.masterGain.gain.setTargetAtTime(MASTER_VOLUME, ctx.currentTime, 0.18);
      this.startAmbientSchedulers();
      return true;
    } catch {
      return false;
    }
  }

  public disable(): void {
    this.enabled = false;
    setAudioPlaying(false);
    this.stopAmbientSchedulers();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  public setScene(scene: SoundScene): void {
    if (this.scene === scene) return;
    this.scene = scene;
    if (this.ctx) this.applySceneMix();
  }

  // Physical Minnaert bubble upward-chirp water droplet in a misty valley.
  public playWaterDrop(normX = 0.5, strength = 0.8): void {
    if (!this.enabled || !this.ctx || document.hidden) return;
    const nowMs = performance.now();
    if (nowMs - this.lastDropMs < 110) return;
    this.lastDropMs = nowMs;

    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const clampedStrength = Math.min(1, Math.max(0.18, strength));
    const baseFreq =
      360 + (1 - clampedStrength) * 150 + (Math.random() - 0.5) * 110;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.08, t0 + 0.055);

    const gain = ctx.createGain();
    const peak = 0.088 * clampedStrength;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.115);

    osc.connect(gain);
    this.connectPanned(gain, (normX - 0.5) * 1.1, 0.56, 1.0);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  }

  // Silky, clearly audible curling mist & cloud-wind transition (weightless in both directions, no bell).
  public playTransition(direction: 1 | -1): void {
    if (
      !this.enabled ||
      !this.ctx ||
      !this.pinkBuffer ||
      !this.brownBuffer ||
      document.hidden
    ) {
      return;
    }
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.012;
    const duration = 1.68;

    // Layer A: Warm velvety cloud-veil body (bandpass brown noise — zero heavy sub-bass boom).
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = this.brownBuffer;
    bodySrc.loop = true;

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.Q.value = 0.72;
    if (direction > 0) {
      bodyFilter.frequency.setValueAtTime(185, t0);
      bodyFilter.frequency.exponentialRampToValueAtTime(380, t0 + 0.65);
      bodyFilter.frequency.exponentialRampToValueAtTime(210, t0 + duration);
    } else {
      bodyFilter.frequency.setValueAtTime(350, t0);
      bodyFilter.frequency.exponentialRampToValueAtTime(200, t0 + 0.72);
      bodyFilter.frequency.exponentialRampToValueAtTime(230, t0 + duration);
    }

    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.0001;
    bodyGain.gain.setValueCurveAtTime(
      createSmoothBellCurve(0.46, 64, 1.55),
      t0,
      duration,
    );

    bodySrc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    this.connectPanned(bodyGain, 0, 0.78, 0.78);
    bodySrc.start(t0, Math.random() * 4.5);
    bodySrc.stop(t0 + duration + 0.06);

    // Layer B: Primary silky mist-wind sweep gliding effortlessly across stereo space.
    const mistSrc = ctx.createBufferSource();
    mistSrc.buffer = this.pinkBuffer;
    mistSrc.loop = true;

    const mistFilter = ctx.createBiquadFilter();
    mistFilter.type = 'bandpass';
    mistFilter.Q.value = 1.1;
    if (direction > 0) {
      mistFilter.frequency.setValueAtTime(340, t0);
      mistFilter.frequency.exponentialRampToValueAtTime(980, t0 + 0.62);
      mistFilter.frequency.exponentialRampToValueAtTime(330, t0 + duration);
    } else {
      mistFilter.frequency.setValueAtTime(900, t0);
      mistFilter.frequency.exponentialRampToValueAtTime(340, t0 + 0.68);
      mistFilter.frequency.exponentialRampToValueAtTime(420, t0 + duration);
    }

    const mistGain = ctx.createGain();
    mistGain.gain.value = 0.0001;
    mistGain.gain.setValueCurveAtTime(
      createSmoothBellCurve(0.62, 64, 1.6),
      t0,
      duration,
    );

    mistSrc.connect(mistFilter);
    mistFilter.connect(mistGain);
    if (
      typeof ctx.createStereoPanner === 'function' &&
      this.dryBus &&
      this.wetBus
    ) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(direction > 0 ? -0.35 : 0.35, t0);
      panner.pan.linearRampToValueAtTime(
        direction > 0 ? 0.35 : -0.35,
        t0 + duration,
      );
      mistGain.connect(panner);
      const dg = ctx.createGain();
      dg.gain.value = 0.76;
      const wg = ctx.createGain();
      wg.gain.value = 0.96;
      panner.connect(dg);
      panner.connect(wg);
      dg.connect(this.dryBus);
      wg.connect(this.wetBus);
    } else {
      this.connectPanned(mistGain, direction * 0.16, 0.76, 0.96);
    }
    mistSrc.start(t0, Math.random() * 4.5);
    mistSrc.stop(t0 + duration + 0.06);

    // Layer C: Airy silver-mist silk whisper right at the crest of the cloud veil.
    const airStart = t0 + 0.08;
    const airDuration = 1.38;
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.pinkBuffer;
    airSrc.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.Q.value = 1.45;
    if (direction > 0) {
      airFilter.frequency.setValueAtTime(920, airStart);
      airFilter.frequency.exponentialRampToValueAtTime(1680, airStart + 0.52);
      airFilter.frequency.exponentialRampToValueAtTime(680, airStart + airDuration);
    } else {
      airFilter.frequency.setValueAtTime(1520, airStart);
      airFilter.frequency.exponentialRampToValueAtTime(780, airStart + 0.58);
      airFilter.frequency.exponentialRampToValueAtTime(960, airStart + airDuration);
    }

    const airGain = ctx.createGain();
    airGain.gain.value = 0.0001;
    airGain.gain.setValueCurveAtTime(
      createSmoothBellCurve(0.3, 64, 1.75),
      airStart,
      airDuration,
    );

    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    this.connectPanned(airGain, direction * 0.22, 0.55, 0.95);
    airSrc.start(airStart, Math.random() * 4.5);
    airSrc.stop(airStart + airDuration + 0.06);
  }

  // Opening a Project study modal: soft Xuan-paper scroll unfurl + warm E-minor silk dyad.
  public playScrollOpen(): void {
    if (!this.enabled || !this.ctx || !this.pinkBuffer || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(840, t0);
    filter.frequency.exponentialRampToValueAtTime(1750, t0 + 0.26);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.088, t0 + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);

    src.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, 0, 0.65, 0.55);
    src.start(t0, Math.random() * 4);
    src.stop(t0 + 0.38);

    this.playSilkString(P.E4, 0.11, { pan: -0.14, delaySec: 0.02, warmth: 0.66 });
    this.playSilkString(P.B4, 0.085, { pan: 0.16, delaySec: 0.095, warmth: 0.68 });
  }

  // Closing a Project study modal: soft descending parchment fold + quiet B3 silk settle.
  public playScrollClose(): void {
    if (!this.enabled || !this.ctx || !this.pinkBuffer || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(1420, t0);
    filter.frequency.exponentialRampToValueAtTime(580, t0 + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.068, t0 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);

    src.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, 0, 0.62, 0.48);
    src.start(t0, Math.random() * 4);
    src.stop(t0 + 0.28);

    this.playSilkString(P.B3, 0.085, { pan: 0, delaySec: 0.01, warmth: 0.7 });
  }

  // Turning modal project page or unfolding a mobile Journey milestone.
  public playPageTurn(direction: -1 | 1 = 1): void {
    if (!this.enabled || !this.ctx || !this.pinkBuffer || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(direction > 0 ? 1120 : 1520, t0);
    filter.frequency.exponentialRampToValueAtTime(
      direction > 0 ? 1620 : 1020,
      t0 + 0.13,
    );

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.056, t0 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);

    src.connect(filter);
    filter.connect(gain);
    this.connectPanned(gain, direction * 0.2, 0.66, 0.42);
    src.start(t0, Math.random() * 4);
    src.stop(t0 + 0.16);

    const wood = ctx.createOscillator();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(direction > 0 ? 390 : 330, t0);
    wood.frequency.exponentialRampToValueAtTime(200, t0 + 0.032);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, t0);
    wg.gain.linearRampToValueAtTime(0.032, t0 + 0.004);
    wg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
    wood.connect(wg);
    this.connectPanned(wg, direction * 0.18, 0.62, 0.35);
    wood.start(t0);
    wood.stop(t0 + 0.05);
  }

  // Warm E-minor pentatonic silk string touch when hovering a Journey milestone.
  public playMilestoneChime(index: number): void {
    if (!this.enabled || !this.ctx || document.hidden) return;
    const nowMs = performance.now();
    if (nowMs - this.lastMilestoneMs < 240) return;
    this.lastMilestoneMs = nowMs;

    const notes = [P.E4, P.G4, P.A4, P.B4];
    const freq = notes[index % notes.length] ?? P.E4;
    const pan = (index / 3 - 0.5) * 0.7;
    this.playSilkString(freq, 0.088, { pan, warmth: 0.68, dryLevel: 0.56, wetLevel: 0.92 });
  }

  // Ultra-subtle wooden brush-rest tap when moving focus across Skill cards.
  public playBambooTap(index: number): void {
    if (!this.enabled || !this.ctx || document.hidden) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTapMs < 190) return;
    this.lastTapMs = nowMs;

    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const freq = 295 + (index % 6) * 24;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, t0 + 0.038);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.026, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);

    osc.connect(gain);
    this.connectPanned(gain, ((index % 2) - 0.5) * 0.45, 0.58, 0.45);
    osc.start(t0);
    osc.stop(t0 + 0.065);
  }
}

export const inkSoundscape = new InkSoundscapeEngine();
