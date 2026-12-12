import type { Layer } from './synthTypes';

/** Recursos que se arman una sola vez por contexto: ruido blanco y onda de pulso al 25 %. */
export interface SynthKit {
  ctx: AudioContext;
  noise: AudioBuffer;
  pulse: PeriodicWave;
}

export function createSynthKit(ctx: AudioContext): SynthKit {
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return { ctx, noise, pulse: createPulseWave(ctx, 0.25) };
}

/** Onda de pulso (el sonido "Nintendo") a partir de su serie de Fourier. */
function createPulseWave(ctx: AudioContext, duty: number): PeriodicWave {
  const harmonics = 32;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n += 1) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  return ctx.createPeriodicWave(real, imag);
}

const silent = 0.0001;

/**
 * Toca una capa en `when` hacia `dest`. `pitch` multiplica la frecuencia (jitter y notas).
 * Devuelve cuándo termina, para contar voces.
 */
export function playLayer(kit: SynthKit, layer: Layer, when: number, dest: AudioNode, pitch = 1, level = 1): number {
  const { ctx } = kit;
  const start = when + (layer.delay ?? 0);
  const end = start + layer.dur;
  const attack = Math.min(layer.attack ?? 0.005, layer.dur * 0.5);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(silent, start);
  amp.gain.linearRampToValueAtTime(Math.max(silent, layer.gain * level), start + attack);
  amp.gain.exponentialRampToValueAtTime(silent, end);
  amp.connect(dest);

  let head: AudioNode = amp;
  if (layer.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = layer.filter.type;
    filter.Q.value = layer.filter.q ?? 0.8;
    filter.frequency.setValueAtTime(layer.filter.freq, start);
    if (layer.filter.to) filter.frequency.exponentialRampToValueAtTime(layer.filter.to, end);
    filter.connect(amp);
    head = filter;
  }

  if (layer.wave === 'noise') {
    const noise = noiseSource(kit);
    noise.playbackRate.value = pitch;
    noise.connect(head);
    // El ruido arranca en un punto al azar del buffer: dos golpes seguidos no suenan idénticos.
    noise.start(start, Math.random() * kit.noise.duration * 0.5);
    return finish(noise, amp, end);
  }
  const source = toneSource(kit, layer, start, end, pitch);
  source.connect(head);
  source.start(start);
  return finish(source, amp, end);
}

function finish(source: AudioScheduledSourceNode, amp: GainNode, end: number): number {
  source.stop(end + 0.02);
  source.onended = () => amp.disconnect();
  return end;
}

function noiseSource(kit: SynthKit): AudioBufferSourceNode {
  const source = kit.ctx.createBufferSource();
  source.buffer = kit.noise;
  source.loop = true;
  return source;
}

function toneSource(kit: SynthKit, layer: Layer, start: number, end: number, pitch: number): AudioScheduledSourceNode {
  const osc = kit.ctx.createOscillator();
  if (layer.wave === 'pulse') osc.setPeriodicWave(kit.pulse);
  else osc.type = layer.wave as OscillatorType;
  osc.frequency.setValueAtTime(layer.from * pitch, start);
  if (layer.to) osc.frequency.exponentialRampToValueAtTime(layer.to * pitch, end);
  return osc;
}
