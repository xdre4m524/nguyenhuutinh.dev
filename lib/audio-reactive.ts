'use client';

export type AudioEnergy = {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  bars: [number, number, number, number];
  active: boolean;
};

type AudioGraph = {
  context: AudioContext;
  analyser: AnalyserNode;
  bins: Uint8Array<ArrayBuffer>;
};

let activeGraph: AudioGraph | null = null;
let playing = false;
let lastSampleMs = -1;

const state: AudioEnergy = {
  bass: 0,
  mid: 0,
  treble: 0,
  energy: 0,
  bars: [0, 0, 0, 0],
  active: false,
};

export function attachAnalyserNode(
  context: AudioContext,
  analyser: AnalyserNode,
): void {
  const bins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  activeGraph = { context, analyser, bins };
}

export function setAudioPlaying(isPlaying: boolean): void {
  playing = isPlaying;
  if (isPlaying && activeGraph && activeGraph.context.state === 'suspended') {
    void activeGraph.context.resume().catch(() => undefined);
  }
}

function bandAverage(
  bins: Uint8Array<ArrayBuffer>,
  start: number,
  end: number,
): number {
  const clampedStart = Math.max(0, start);
  const clampedEnd = Math.min(bins.length, end);
  if (clampedEnd <= clampedStart) return 0;
  let sum = 0;
  for (let i = clampedStart; i < clampedEnd; i += 1) {
    sum += bins[i];
  }
  return sum / ((clampedEnd - clampedStart) * 255);
}

/**
 * Samples smoothed frequency energy at most once per animation frame so all
 * visual canvases (smoke, dragon, embers, audio bars) share one cheap FFT read.
 */
export function sampleAudioEnergy(): AudioEnergy {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - lastSampleMs < 12) return state;
  lastSampleMs = now;

  if (!playing || !activeGraph || activeGraph.context.state !== 'running') {
    state.bass *= 0.84;
    state.mid *= 0.84;
    state.treble *= 0.84;
    state.energy *= 0.84;
    state.bars[0] *= 0.84;
    state.bars[1] *= 0.84;
    state.bars[2] *= 0.84;
    state.bars[3] *= 0.84;
    state.active = state.energy > 0.01;
    return state;
  }

  activeGraph.analyser.getByteFrequencyData(activeGraph.bins);
  const b0 = bandAverage(activeGraph.bins, 0, 5);
  const b1 = bandAverage(activeGraph.bins, 5, 14);
  const b2 = bandAverage(activeGraph.bins, 14, 28);
  const b3 = bandAverage(activeGraph.bins, 28, 48);

  const smooth = 0.28;
  state.bass += (b0 - state.bass) * smooth;
  state.mid += (b1 - state.mid) * smooth;
  state.treble += ((b2 + b3) * 0.5 - state.treble) * smooth;
  const total = b0 * 0.45 + b1 * 0.35 + b2 * 0.14 + b3 * 0.06;
  state.energy += (total - state.energy) * smooth;

  state.bars[0] += (b0 - state.bars[0]) * 0.36;
  state.bars[1] += (b1 - state.bars[1]) * 0.36;
  state.bars[2] += (b2 - state.bars[2]) * 0.36;
  state.bars[3] += (b3 - state.bars[3]) * 0.36;
  state.active = true;

  return state;
}
