/**
 * Matemática de los gestos de dos dedos, sin Phaser para poder probarla: cuándo un par de dedos
 * está girando (y no acercando) y cuándo fue apenas un toque.
 */
export interface FingerPair {
  distance: number;
  /** Ángulo de la línea entre los dedos, en radianes. */
  angle: number;
}

/** Cuánto hay que girar los dedos para que el mundo dé un cuarto de vuelta (~32°). */
export const twistAngle = 0.56;
/** Si en el camino se abrieron o cerraron más que esto, era un pellizco. */
const twistMaxStretch = 0.32;

export const fingerPair = (a: { x: number; y: number }, b: { x: number; y: number }): FingerPair => ({
  distance: Math.hypot(b.x - a.x, b.y - a.y),
  angle: Math.atan2(b.y - a.y, b.x - a.x),
});

/** Diferencia de ángulos por el camino corto (-π..π). */
export const angleDelta = (from: number, to: number): number => {
  const raw = (to - from) % (Math.PI * 2);
  return raw > Math.PI ? raw - Math.PI * 2 : raw < -Math.PI ? raw + Math.PI * 2 : raw;
};

/** Hacia dónde gira el mundo con este gesto: 1 a la derecha, -1 a la izquierda, 0 todavía no. */
export function twistDirection(start: FingerPair, now: FingerPair): 1 | -1 | 0 {
  const stretch = Math.abs(now.distance / Math.max(1, start.distance) - 1);
  const turned = angleDelta(start.angle, now.angle);
  if (stretch > twistMaxStretch || Math.abs(turned) < twistAngle) return 0;
  return turned > 0 ? 1 : -1;
}

const tapMaxMs = 260;
const tapMaxTravel = 14;

/** Dos dedos que apoyaron y se levantaron enseguida, casi sin moverse. */
export const isTwoFingerTap = (elapsedMs: number, travel: number): boolean => elapsedMs <= tapMaxMs && travel <= tapMaxTravel;
