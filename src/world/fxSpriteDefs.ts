/**
 * Efectos pixel art dibujados en Pixelwright (proyecto "This Is Argentina · Efectos").
 * Cada uno es una tira horizontal en public/fx; los blancos y grises se tiñen con setTint.
 */
export type FxSpriteKey = 'fxHit' | 'fxExplosion' | 'fxPuff' | 'fxCast' | 'fxSparkle';

export interface FxSpriteDef {
  width: number;
  height: number;
  /** Duración de cada frame en ms. */
  durations: number[];
  /** Punto de apoyo vertical (0 arriba, 1 abajo): dónde "toca" el efecto. */
  originY: number;
}

const repeat = (ms: number, times: number): number[] => Array.from({ length: times }, () => ms);

export const fxSprites: Record<FxSpriteKey, FxSpriteDef> = {
  fxHit: { width: 24, height: 24, durations: repeat(45, 6), originY: 0.5 },
  fxExplosion: { width: 64, height: 64, durations: [...repeat(80, 4), ...repeat(170, 4), ...repeat(280, 4)], originY: 52 / 64 },
  fxPuff: { width: 32, height: 24, durations: [50, 60, 70, 80, 90, 100, 110], originY: 0.75 },
  fxCast: { width: 48, height: 64, durations: repeat(70, 10), originY: 56 / 64 },
  fxSparkle: { width: 24, height: 24, durations: repeat(80, 8), originY: 0.5 },
};
