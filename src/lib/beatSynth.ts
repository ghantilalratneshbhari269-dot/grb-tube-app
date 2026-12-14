export type StudioStyleId = 'bhojpuri808' | 'djBass' | 'ballad' | 'thumka';

interface StyleRecipe {
  tempo: number;
  kickSteps: number[];
  snareSteps: number[];
  hats: boolean;
  bass: 'eighths' | 'quarters' | 'sustain';
  pad: boolean;
  kickDecay: number;
  gain: number;
}

const RECIPES: Record<StudioStyleId, StyleRecipe> = {
  bhojpuri808: { tempo: 98, kickSteps: [0, 3, 6], snareSteps: [2, 6], hats: true, bass: 'eighths', pad: false, kickDecay: 0.9, gain: 0.85 },
  djBass: { tempo: 126, kickSteps: [0, 2, 4, 6], snareSteps: [2, 6], hats: true, bass: 'quarters', pad: false, kickDecay: 0.35, gain: 0.8 },
  ballad: { tempo: 72, kickSteps: [0], snareSteps: [4], hats: false, bass: 'sustain', pad: true, kickDecay: 0.5, gain: 0.7 },
  thumka: { tempo: 110, kickSteps: [0, 5], snareSteps: [], hats: true, bass: 'quarters', pad: false, kickDecay: 0.3, gain: 0.8 },
};

const BAR_COUNT = 8;
const BEATS_PER_BAR = 4;
const STEPS_PER_BAR = 8;
const SAMPLE_RATE = 44100;
const PROGRESSION_ROOTS = [110, 87.31, 130.81, 98];

export function styleIdForText(text: string): StudioStyleId {
  const lower = text.toLowerCase();
  if (lower.includes('dj') || lower.includes('remix') || lower.includes('bass')) return 'djBass';
  if (lower.includes('ballad') || lower.includes('sad') || lower.includes('romantic')) return 'ballad';
  if (lower.includes('thumka') || lower.includes('folk')) return 'thumka';
  return 'bhojpuri808';
}

export function tempoForStyle(styleId: StudioStyleId): number {
  return RECIPES[styleId].tempo;
}

export function previewDurationSeconds(tempo: number): number {
  return Math.round((BAR_COUNT * BEATS_PER_BAR * 60) / tempo);
}

function createNoise(ctx: OfflineAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, SAMPLE_RATE, SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function scheduleKick(ctx: OfflineAudioContext, out: AudioNode, time: number, decay: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(140, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + decay * 0.6);
  gain.gain.setValueAtTime(1, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);
  osc.connect(gain).connect(out);
  osc.start(time);
  osc.stop(time + decay);
}

function scheduleSnare(ctx: OfflineAudioContext, out: AudioNode, noise: AudioBuffer, time: number) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  gain.gain.setValueAtTime(0.5, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
  source.connect(filter).connect(gain).connect(out);
  source.start(time, Math.random() * 0.5);
  source.stop(time + 0.2);
}

function scheduleHat(ctx: OfflineAudioContext, out: AudioNode, noise: AudioBuffer, time: number) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noise;
  filter.type = 'highpass';
  filter.frequency.value = 7000;
  gain.gain.setValueAtTime(0.18, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
  source.connect(filter).connect(gain).connect(out);
  source.start(time, Math.random() * 0.5);
  source.stop(time + 0.05);
}

function scheduleBass(ctx: OfflineAudioContext, out: AudioNode, freq: number, time: number, length: number) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = freq;
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.35, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, time + length);
  osc.connect(filter).connect(gain).connect(out);
  osc.start(time);
  osc.stop(time + length);
}

function schedulePad(ctx: OfflineAudioContext, out: AudioNode, root: number, time: number, length: number) {
  for (const ratio of [1, 1.26, 1.5]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = root * 2 * ratio;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.09, time + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + length);
  }
}

export async function renderPreview(style: string, tempo: number): Promise<AudioBuffer> {
  const recipe = RECIPES[styleIdForText(style)];
  const duration = previewDurationSeconds(tempo);
  const ctx = new OfflineAudioContext(2, SAMPLE_RATE * duration, SAMPLE_RATE);
  const noise = createNoise(ctx);

  const master = ctx.createGain();
  master.gain.value = recipe.gain;
  master.gain.setValueAtTime(recipe.gain, duration - 1);
  master.gain.linearRampToValueAtTime(0, duration);
  master.connect(ctx.destination);

  const stepSeconds = (60 / tempo) / 2;
  const barSeconds = stepSeconds * STEPS_PER_BAR;

  for (let bar = 0; bar < BAR_COUNT; bar++) {
    const root = PROGRESSION_ROOTS[bar % PROGRESSION_ROOTS.length];
    const barStart = bar * barSeconds;

    if (recipe.bass === 'sustain') scheduleBass(ctx, master, root, barStart, barSeconds);

    for (let step = 0; step < STEPS_PER_BAR; step++) {
      const time = barStart + step * stepSeconds;
      if (recipe.kickSteps.includes(step)) scheduleKick(ctx, master, time, recipe.kickDecay);
      if (recipe.snareSteps.includes(step)) scheduleSnare(ctx, master, noise, time);
      if (recipe.hats && step % 2 === 1) scheduleHat(ctx, master, noise, time);
      if (recipe.bass === 'eighths') scheduleBass(ctx, master, root, time, stepSeconds * 0.9);
      if (recipe.bass === 'quarters' && step % 2 === 0) scheduleBass(ctx, master, root, time, stepSeconds * 1.8);
    }

    if (recipe.pad) schedulePad(ctx, master, root, barStart, barSeconds);
  }

  return ctx.startRendering();
}

export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const view = new DataView(new ArrayBuffer(44 + dataSize));

  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, dataSize, true);

  const channelData = Array.from({ length: channels }, (_, ch) => buffer.getChannelData(ch));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (const data of channelData) {
      const sample = Math.max(-1, Math.min(1, data[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += bytesPerSample;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}
