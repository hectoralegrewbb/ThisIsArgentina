/**
 * Piezas de sonido 8-bit descriptas como datos: una capa es un oscilador (o ruido)
 * con su envolvente. Todo se genera por código, sin archivos de audio.
 */
export type Wave = 'square' | 'pulse' | 'triangle' | 'sawtooth' | 'sine' | 'noise';

export interface Layer {
  wave: Wave;
  /** Frecuencia inicial en Hz (en ruido, frecuencia del filtro si no hay filtro propio). */
  from: number;
  /** Frecuencia final: barrido exponencial durante la capa. */
  to?: number;
  /** Duración en segundos. */
  dur: number;
  /** Subida en segundos (por defecto 5 ms, sin clic). */
  attack?: number;
  /** Volumen de la capa, 0..1. */
  gain: number;
  /** Arranque relativo en segundos (para jingles de varias notas). */
  delay?: number;
  filter?: { type: BiquadFilterType; freq: number; to?: number; q?: number };
}

export interface SfxRecipe {
  layers: Layer[];
  /** Variación de tono al azar, en semitonos (evita que un golpe repetido canse). */
  jitter?: number;
  /** Separación mínima entre dos disparos del mismo sonido, en ms. */
  minGapMs?: number;
}
