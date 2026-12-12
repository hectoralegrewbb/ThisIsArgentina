import { midiToHz, notesAt, stepsPerBar, type MusicTheme } from './musicThemes';
import { playLayer, type SynthKit } from './synth';

/** calm: menú y pausa (sin batería). full: en partida. */
export type MusicMode = 'calm' | 'full';

const lookAheadSec = 0.15;
const tickMs = 30;

/**
 * Secuenciador chiptune: agenda notas un poquito adelante del reloj de audio
 * (así el timing no depende de que el hilo de JS esté libre).
 */
export class MusicPlayer {
  private readonly bus: GainNode;
  private theme: MusicTheme | null = null;
  private mode: MusicMode = 'calm';
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly kit: SynthKit, dest: AudioNode) {
    this.bus = kit.ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(dest);
  }

  play(theme: MusicTheme, mode: MusicMode): void {
    this.mode = mode;
    if (this.theme === theme && this.timer) return;
    this.theme = theme;
    this.step = 0;
    this.nextTime = this.kit.ctx.currentTime + 0.1;
    this.fadeTo(1, 0.6);
    if (!this.timer) this.timer = setInterval(() => this.schedule(), tickMs);
  }

  setMode(mode: MusicMode): void {
    this.mode = mode;
  }

  stop(fadeSec = 0.6): void {
    if (!this.timer) return;
    this.fadeTo(0, fadeSec);
    const timer = this.timer;
    this.timer = null;
    this.theme = null;
    setTimeout(() => clearInterval(timer), fadeSec * 1000 + 50);
  }

  private fadeTo(value: number, seconds: number): void {
    const now = this.kit.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setValueAtTime(this.bus.gain.value, now);
    this.bus.gain.linearRampToValueAtTime(value, now + seconds);
  }

  private schedule(): void {
    const theme = this.theme;
    if (!theme) return;
    const stepSec = 60 / theme.bpm / 4;
    // Si el contexto estuvo suspendido, no recupera notas atrasadas de golpe.
    if (this.nextTime < this.kit.ctx.currentTime - 0.2) this.nextTime = this.kit.ctx.currentTime + 0.05;
    while (this.nextTime < this.kit.ctx.currentTime + lookAheadSec) {
      this.playStep(theme, this.step, this.nextTime, stepSec);
      this.step += 1;
      this.nextTime += stepSec;
    }
  }

  private playStep(theme: MusicTheme, step: number, when: number, stepSec: number): void {
    const notes = notesAt(theme, step);
    const full = this.mode === 'full';
    const accent = step % stepsPerBar === 0 ? 1.15 : 1;
    if (notes.lead !== null) {
      playLayer(this.kit, { wave: 'pulse', from: midiToHz(notes.lead), dur: stepSec * 1.7, gain: (full ? 0.1 : 0.07) * accent }, when, this.bus);
    }
    if (notes.bass !== null) {
      playLayer(this.kit, { wave: 'triangle', from: midiToHz(notes.bass), dur: stepSec * 1.8, gain: full ? 0.26 : 0.18 }, when, this.bus);
    }
    if (!full) return;
    if (notes.kick) playLayer(this.kit, { wave: 'sine', from: 140, to: 45, dur: 0.14, gain: 0.32 }, when, this.bus);
    if (notes.snare) {
      playLayer(this.kit, { wave: 'noise', from: 1800, dur: 0.1, gain: 0.11, filter: { type: 'bandpass', freq: 1800, q: 0.9 } }, when, this.bus);
    }
    if (notes.hat) {
      playLayer(this.kit, { wave: 'noise', from: 7000, dur: 0.03, gain: 0.05, filter: { type: 'highpass', freq: 6500 } }, when, this.bus);
    }
  }
}
