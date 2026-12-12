import type { FactionId } from '../factions/types';

/**
 * Temas chiptune por facción, escritos como patrones de 16 pasos por compás (4 compases).
 * Bajo: x raíz, f quinta, h octava, . silencio. Melodía: dígito = grados de la escala
 * sobre la raíz del acorde del compás. Batería: x golpe, . silencio.
 */
export interface MusicTheme {
  name: string;
  bpm: number;
  /** Nota MIDI de la tónica para la melodía. */
  root: number;
  scale: 'major' | 'minor';
  /** Grado (0 = I) del acorde de cada compás. */
  chords: [number, number, number, number];
  bass: string;
  lead: [string, string, string, string];
  kick: string;
  snare: string;
  hat: string;
}

export const stepsPerBar = 16;
export const barsPerLoop = 4;

export const scales: Record<MusicTheme['scale'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

export const musicThemes: Record<FactionId, MusicTheme> = {
  peronismo: {
    name: 'Marcha de la plaza',
    bpm: 116,
    root: 72,
    scale: 'major',
    chords: [0, 3, 4, 0],
    bass: 'x...x...x...f...',
    lead: ['0.2.4...2.0.....', '0.2.3...5.3.2...', '4.4.3.2.1...1...', '2.1.0...0.......'],
    kick: 'x...x...x...x.x.',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
  },
  zurdos: {
    name: 'Corte y bombo',
    bpm: 124,
    root: 74,
    scale: 'minor',
    chords: [0, 5, 6, 0],
    bass: 'x.x.x.x.f.f.x.x.',
    lead: ['0...0.2.4...2...', '0.2.4.5.4...2...', '0...1.2.3...4...', '4.2.0...0.......'],
    kick: 'x.......x.x.....',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.x.',
  },
  liberales: {
    name: 'Tic del mercado',
    bpm: 128,
    root: 76,
    scale: 'major',
    chords: [0, 4, 5, 3],
    bass: 'x.h.x.h.x.h.x.h.',
    lead: ['0.2.4.6.4.2.0...', '0.2.4.6.7.6.4...', '0.2.4.6.4.2.0...', '4.3.2.1.0.......'],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
  },
  derecha: {
    name: 'Orden cerrado',
    bpm: 100,
    root: 70,
    scale: 'minor',
    chords: [0, 0, 5, 4],
    bass: 'x...x...f...x...',
    lead: ['0...0.0.2...4...', '4...2...0.......', '2...2.2.4...5...', '4.2.1...0.......'],
    kick: 'x.......x.......',
    snare: 'x..xx.x.x..xx.x.',
    hat: '................',
  },
  k: {
    name: 'Cumbia de cadena',
    bpm: 104,
    root: 67,
    scale: 'major',
    chords: [0, 4, 0, 4],
    bass: 'x..f..x.x..f..x.',
    lead: ['2.1.0.1.2.2.2...', '1.1.1...2.4.4...', '2.1.0.1.2.2.2.2.', '1.1.2.1.0.......'],
    kick: 'x.......x.......',
    snare: '....x.......x...',
    hat: 'x.xxx.xxx.xxx.xx',
  },
};

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Nota MIDI de un grado de la escala (los grados de 7 en adelante suben de octava). */
export function degreeToMidi(theme: MusicTheme, degree: number): number {
  const scale = scales[theme.scale];
  const octave = Math.floor(degree / scale.length);
  const index = ((degree % scale.length) + scale.length) % scale.length;
  return theme.root + scale[index] + octave * 12;
}

export interface StepNotes {
  lead: number | null;
  bass: number | null;
  kick: boolean;
  snare: boolean;
  hat: boolean;
}

/** Qué suena en un paso del loop (0..63). Puro, para poder probarlo. */
export function notesAt(theme: MusicTheme, step: number): StepNotes {
  const loopStep = ((step % (stepsPerBar * barsPerLoop)) + stepsPerBar * barsPerLoop) % (stepsPerBar * barsPerLoop);
  const bar = Math.floor(loopStep / stepsPerBar);
  const inBar = loopStep % stepsPerBar;
  const chord = theme.chords[bar];
  const leadChar = theme.lead[bar][inBar];
  const bassChar = theme.bass[inBar];
  const bassOffset: Record<string, number> = { x: 0, f: 4, h: 7 };
  return {
    lead: leadChar >= '0' && leadChar <= '9' ? degreeToMidi(theme, chord + Number(leadChar)) : null,
    bass: bassChar in bassOffset ? degreeToMidi(theme, chord + bassOffset[bassChar]) - 24 : null,
    kick: theme.kick[inBar] === 'x',
    snare: theme.snare[inBar] === 'x',
    hat: theme.hat[inBar] === 'x',
  };
}
