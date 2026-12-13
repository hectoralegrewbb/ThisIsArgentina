/**
 * Reloj de las tropas de refuerzo (habilidades que llaman gente por un rato).
 * Puro: cuántos puntitos quedan alrededor de los pies y cuándo empieza a titilar para avisar que se va.
 */
export const temporaryDots = 6;
/** Segundos finales en los que la tropa titila. */
export const leavingWarning = 3;

export function dotsLeft(remaining: number, total: number, dots = temporaryDots): number {
  if (total <= 0 || remaining <= 0) return 0;
  return Math.min(dots, Math.ceil((remaining / total) * dots));
}

export const isLeavingSoon = (remaining: number): boolean => remaining > 0 && remaining <= leavingWarning;

/** Puntitos en elipse alrededor de la sombra, en píxeles de arte enteros (arranca arriba y gira como un reloj). */
export function dotLayout(radiusX: number, dots = temporaryDots): Array<{ x: number; y: number }> {
  const radiusY = radiusX / 2;
  return Array.from({ length: dots }, (_, i) => {
    const angle = -Math.PI / 2 + (i / dots) * Math.PI * 2;
    return { x: Math.round(Math.cos(angle) * radiusX), y: Math.round(Math.sin(angle) * radiusY) };
  });
}
