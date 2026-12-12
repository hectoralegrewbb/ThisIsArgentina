/**
 * Curva de la pantalla de carga: el 70 % avanza rápido y el 30 % final va lento,
 * con un tiempo mínimo fijo para que se perciba el arranque.
 */
export const loaderDurationMs = 2600;
const fastTimeShare = 0.3;
const fastProgressShare = 0.7;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

export function loaderProgress(elapsedMs: number, durationMs = loaderDurationMs): number {
  const t = Math.min(1, Math.max(0, elapsedMs / durationMs));
  if (t <= fastTimeShare) return fastProgressShare * easeOutCubic(t / fastTimeShare);
  const slowT = (t - fastTimeShare) / (1 - fastTimeShare);
  return fastProgressShare + (1 - fastProgressShare) * easeInOutSine(slowT);
}
