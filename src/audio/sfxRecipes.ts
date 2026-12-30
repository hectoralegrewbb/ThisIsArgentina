import type { HapticKind } from '../core/haptics';
import type { Layer, SfxRecipe } from './synthTypes';

/**
 * Banco de efectos 8-bit. Regla de juice: lo que pasa todo el tiempo (golpes, disparos)
 * suena corto y bajito; lo raro (subir de nivel, derrumbes, ganar) suena grande.
 */
export type SfxId =
  | 'uiTap'
  | 'uiSelect'
  | 'uiBoxSelect'
  | 'uiConfirm'
  | 'uiOrder'
  | 'uiAttackOrder'
  | 'uiDenied'
  | 'uiAbility'
  | 'levelUp'
  | 'capture'
  | 'alert'
  | 'chime'
  | 'victory'
  | 'defeat'
  | 'swing'
  | 'shot'
  | 'hit'
  | 'structureHit'
  | 'death'
  | 'vehicleDeath'
  | 'collapse'
  | 'explosion'
  | 'heal'
  | 'repaired'
  | 'splash'
  | 'coin'
  | 'relicPickup'
  | 'build'
  | 'turn'
  | 'voiceLow'
  | 'voiceMid'
  | 'voiceHigh'
  | 'clipping';

/** Una nota corta de jingle. */
const note = (wave: Layer['wave'], hz: number, delay: number, dur: number, gain: number): Layer => ({ wave, from: hz, dur, delay, gain });

export const sfxRecipes: Record<SfxId, SfxRecipe> = {
  uiTap: { layers: [{ wave: 'pulse', from: 1250, dur: 0.035, gain: 0.18 }], minGapMs: 30 },
  uiSelect: { layers: [{ wave: 'pulse', from: 880, to: 1320, dur: 0.06, gain: 0.2 }], jitter: 0.3, minGapMs: 40 },
  uiBoxSelect: {
    layers: [note('pulse', 880, 0, 0.04, 0.18), note('pulse', 1175, 0.05, 0.05, 0.18)],
    minGapMs: 60,
  },
  uiConfirm: { layers: [note('square', 660, 0, 0.05, 0.16), note('square', 990, 0.055, 0.08, 0.16)], minGapMs: 60 },
  uiOrder: { layers: [{ wave: 'square', from: 520, to: 720, dur: 0.07, gain: 0.16 }], jitter: 0.4, minGapMs: 50 },
  uiAttackOrder: {
    layers: [
      { wave: 'sawtooth', from: 320, to: 180, dur: 0.09, gain: 0.16, filter: { type: 'lowpass', freq: 2200 } },
      { wave: 'noise', from: 3000, dur: 0.03, gain: 0.12, filter: { type: 'highpass', freq: 2500 } },
    ],
    jitter: 0.3,
    minGapMs: 50,
  },
  uiDenied: {
    layers: [
      { wave: 'square', from: 220, dur: 0.08, gain: 0.16, filter: { type: 'lowpass', freq: 1400 } },
      { wave: 'square', from: 165, dur: 0.12, delay: 0.09, gain: 0.16, filter: { type: 'lowpass', freq: 1400 } },
    ],
    minGapMs: 150,
  },
  uiAbility: {
    layers: [
      { wave: 'noise', from: 400, dur: 0.35, attack: 0.08, gain: 0.22, filter: { type: 'bandpass', freq: 400, to: 2600, q: 2 } },
      { wave: 'pulse', from: 392, to: 1176, dur: 0.3, gain: 0.14 },
    ],
    minGapMs: 120,
  },
  levelUp: {
    layers: [
      note('square', 523, 0, 0.08, 0.2),
      note('square', 659, 0.08, 0.08, 0.2),
      note('square', 784, 0.16, 0.08, 0.2),
      note('square', 1047, 0.24, 0.3, 0.22),
      note('triangle', 262, 0.24, 0.35, 0.3),
      { wave: 'noise', from: 6000, dur: 0.4, delay: 0.24, gain: 0.06, filter: { type: 'highpass', freq: 5000 } },
    ],
    minGapMs: 500,
  },
  capture: {
    layers: [note('triangle', 587, 0, 0.09, 0.3), note('pulse', 880, 0.09, 0.16, 0.18), note('triangle', 1175, 0.09, 0.16, 0.2)],
    minGapMs: 300,
  },
  alert: {
    layers: [
      note('pulse', 880, 0, 0.1, 0.16),
      note('pulse', 659, 0.12, 0.1, 0.16),
      note('pulse', 880, 0.24, 0.1, 0.16),
      note('pulse', 659, 0.36, 0.14, 0.16),
    ],
    minGapMs: 1200,
  },
  chime: { layers: [note('sine', 1319, 0, 0.12, 0.2), note('sine', 1976, 0.1, 0.22, 0.16)], minGapMs: 400 },
  victory: {
    layers: [
      note('square', 523, 0, 0.12, 0.2),
      note('square', 659, 0.13, 0.12, 0.2),
      note('square', 784, 0.26, 0.12, 0.2),
      note('square', 1047, 0.39, 0.5, 0.22),
      note('triangle', 131, 0, 0.36, 0.34),
      note('triangle', 196, 0.39, 0.6, 0.34),
      note('pulse', 1319, 0.52, 0.12, 0.12),
      note('pulse', 1568, 0.64, 0.5, 0.12),
    ],
    minGapMs: 2000,
  },
  defeat: {
    layers: [
      { wave: 'sawtooth', from: 392, dur: 0.25, gain: 0.16, filter: { type: 'lowpass', freq: 1200 } },
      { wave: 'sawtooth', from: 370, dur: 0.25, delay: 0.26, gain: 0.16, filter: { type: 'lowpass', freq: 1100 } },
      { wave: 'sawtooth', from: 349, dur: 0.25, delay: 0.52, gain: 0.16, filter: { type: 'lowpass', freq: 1000 } },
      { wave: 'sawtooth', from: 330, to: 300, dur: 0.6, delay: 0.78, gain: 0.18, filter: { type: 'lowpass', freq: 900 } },
      note('triangle', 98, 0.78, 0.6, 0.3),
    ],
    minGapMs: 2000,
  },
  swing: {
    layers: [{ wave: 'noise', from: 1800, dur: 0.08, attack: 0.02, gain: 0.12, filter: { type: 'bandpass', freq: 1800, to: 600, q: 1.5 } }],
    jitter: 1,
    minGapMs: 45,
  },
  shot: {
    layers: [
      { wave: 'noise', from: 3000, dur: 0.05, gain: 0.1, filter: { type: 'highpass', freq: 1800 } },
      { wave: 'square', from: 900, to: 320, dur: 0.05, gain: 0.07 },
    ],
    jitter: 1.5,
    minGapMs: 40,
  },
  hit: {
    layers: [
      { wave: 'noise', from: 1200, dur: 0.06, gain: 0.14, filter: { type: 'lowpass', freq: 1200 } },
      { wave: 'square', from: 170, to: 80, dur: 0.05, gain: 0.1 },
    ],
    jitter: 1.5,
    minGapMs: 45,
  },
  structureHit: {
    layers: [
      { wave: 'noise', from: 700, dur: 0.09, gain: 0.14, filter: { type: 'lowpass', freq: 700 } },
      { wave: 'triangle', from: 110, to: 70, dur: 0.08, gain: 0.2 },
    ],
    jitter: 1,
    minGapMs: 70,
  },
  death: {
    layers: [
      { wave: 'pulse', from: 620, to: 150, dur: 0.2, gain: 0.13 },
      { wave: 'noise', from: 900, dur: 0.12, delay: 0.12, gain: 0.08, filter: { type: 'lowpass', freq: 900 } },
      note('sine', 1568, 0.2, 0.08, 0.06),
    ],
    jitter: 1.5,
    minGapMs: 80,
  },
  vehicleDeath: {
    layers: [
      { wave: 'noise', from: 1500, dur: 0.5, gain: 0.32, filter: { type: 'lowpass', freq: 1500, to: 180 } },
      { wave: 'sine', from: 95, to: 38, dur: 0.45, gain: 0.4 },
    ],
    minGapMs: 120,
  },
  collapse: {
    layers: [
      { wave: 'noise', from: 1200, dur: 0.9, gain: 0.34, filter: { type: 'lowpass', freq: 1200, to: 120 } },
      { wave: 'sine', from: 80, to: 32, dur: 0.85, gain: 0.45 },
      { wave: 'noise', from: 2500, dur: 0.4, delay: 0.35, gain: 0.1, filter: { type: 'bandpass', freq: 2500, q: 2 } },
    ],
    minGapMs: 250,
  },
  explosion: {
    layers: [
      { wave: 'noise', from: 1600, dur: 0.4, gain: 0.26, filter: { type: 'lowpass', freq: 1600, to: 200 } },
      { wave: 'sine', from: 110, to: 45, dur: 0.35, gain: 0.32 },
    ],
    jitter: 1,
    minGapMs: 90,
  },
  heal: { layers: [{ wave: 'sine', from: 880, to: 1320, dur: 0.12, gain: 0.07 }, note('triangle', 1320, 0.08, 0.1, 0.06)], minGapMs: 160 },
  repaired: { layers: [note('triangle', 784, 0, 0.08, 0.22), note('triangle', 1047, 0.08, 0.08, 0.22), note('pulse', 1568, 0.16, 0.2, 0.12)], minGapMs: 600 },
  splash: {
    layers: [
      { wave: 'noise', from: 900, dur: 0.18, gain: 0.16, filter: { type: 'bandpass', freq: 900, to: 400, q: 1.2 } },
      { wave: 'noise', from: 4000, dur: 0.06, gain: 0.08, filter: { type: 'highpass', freq: 3500 } },
    ],
    jitter: 1,
    minGapMs: 90,
  },
  coin: { layers: [note('square', 988, 0, 0.05, 0.12), note('square', 1319, 0.05, 0.12, 0.12)], minGapMs: 120 },
  /** Levantar o entregar un recolectable propio: arpegio que sube y brilla. */
  relicPickup: {
    layers: [
      note('pulse', 784, 0, 0.06, 0.16),
      note('pulse', 988, 0.06, 0.06, 0.16),
      note('pulse', 1175, 0.12, 0.06, 0.16),
      note('square', 1568, 0.18, 0.2, 0.14),
      { wave: 'noise', from: 6000, dur: 0.25, delay: 0.18, gain: 0.05, filter: { type: 'highpass', freq: 5000 } },
    ],
    minGapMs: 300,
  },
  build: {
    layers: [
      { wave: 'noise', from: 2500, dur: 0.035, gain: 0.16, filter: { type: 'bandpass', freq: 2500, q: 3 } },
      { wave: 'noise', from: 2500, dur: 0.035, delay: 0.13, gain: 0.16, filter: { type: 'bandpass', freq: 2300, q: 3 } },
      { wave: 'noise', from: 2500, dur: 0.035, delay: 0.26, gain: 0.16, filter: { type: 'bandpass', freq: 2700, q: 3 } },
      note('square', 196, 0.26, 0.08, 0.08),
    ],
    minGapMs: 300,
  },
  /** Girar el mundo: un barrido que sube y una nota que asienta. */
  turn: {
    layers: [{ wave: 'triangle', from: 260, to: 880, dur: 0.24, gain: 0.13 }, { wave: 'pulse', from: 520, to: 1040, dur: 0.18, gain: 0.05 }, note('square', 1175, 0.24, 0.07, 0.1)],
    minGapMs: 200,
  },
  /** Voces de la burbuja: un "bip" cortito por sílaba, más grave o más agudo según quién habla. */
  voiceLow: { layers: [{ wave: 'triangle', from: 180, to: 160, dur: 0.045, gain: 0.07 }], jitter: 0.6, minGapMs: 55 },
  voiceMid: { layers: [{ wave: 'pulse', from: 420, to: 390, dur: 0.035, gain: 0.05 }], jitter: 0.6, minGapMs: 50 },
  voiceHigh: { layers: [{ wave: 'pulse', from: 760, to: 700, dur: 0.03, gain: 0.045 }], jitter: 0.6, minGapMs: 45 },
  /** Recorte de diario: papel que se da vuelta y cae sobre la mesa. */
  clipping: {
    layers: [
      { wave: 'noise', from: 3000, dur: 0.22, gain: 0.12, filter: { type: 'bandpass', freq: 3200, to: 1400, q: 0.8 } },
      { wave: 'noise', from: 600, dur: 0.08, delay: 0.24, gain: 0.16, filter: { type: 'lowpass', freq: 900 } },
      note('triangle', 392, 0.26, 0.12, 0.08),
    ],
    minGapMs: 400,
  },
};

/**
 * Cada patrón de vibración tiene su sonido: la UI suena donde ya vibraba. `null` es a propósito:
 * los topes y roces se sienten sin sonar, y lo que pasa en el mapa ya suena por su cuenta.
 */
export const hapticSfx: Record<HapticKind, SfxId | null> = {
  tick: null,
  press: null,
  tap: 'uiTap',
  select: 'uiSelect',
  confirm: 'uiConfirm',
  ability: 'uiAbility',
  levelUp: 'levelUp',
  denied: 'uiDenied',
  boxSelect: 'uiBoxSelect',
  order: 'uiOrder',
  attack: 'uiAttackOrder',
  ready: 'uiSelect',
  recruit: null,
  capturing: null,
  capture: 'capture',
  lost: 'alert',
  relic: 'relicPickup',
  fallen: null,
  boom: null,
  heartbeat: null,
  alert: 'alert',
  victory: 'victory',
  defeat: 'defeat',
  turn: 'turn',
};

/** Duración total de un efecto, con sus notas demoradas. */
export const recipeLength = (recipe: SfxRecipe): number => Math.max(...recipe.layers.map((layer) => (layer.delay ?? 0) + layer.dur));
