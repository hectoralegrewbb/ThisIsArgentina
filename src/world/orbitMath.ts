/**
 * Giro tipo diorama (estilo Fez): el mundo gira sobre su eje vertical alrededor del punto que mira la
 * cámara. En pantalla el piso isométrico está aplastado a la mitad, así que girar es: estirar al doble
 * en vertical, rotar y volver a aplastar. Un cuarto de vuelta (90°) cae justo en la vista girada.
 */
export interface Offset {
  x: number;
  y: number;
}

/** Lleva un desplazamiento en pantalla (desde el centro del giro) a su lugar con el piso girado theta. */
export function orbitOffset(dx: number, dy: number, theta: number): Offset {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return { x: dx * cos - 2 * dy * sin, y: 0.5 * dx * sin + dy * cos };
}

/** Curva del giro: un pelito de impulso hacia atrás, acelera, y llega con un leve rebote. */
export function turnEase(k: number, overshoot = 0.9): number {
  const t = Math.min(1, Math.max(0, k));
  const s = overshoot * 1.525;
  if (t < 0.5) {
    const u = 2 * t;
    return (u * u * ((s + 1) * u - s)) / 2;
  }
  const u = 2 * t - 2;
  return (u * u * ((s + 1) * u + s) + 2) / 2;
}

/** Leve alejamiento de cámara a mitad del giro (0 al empezar y al terminar). */
export function turnZoomDip(k: number, depth = 0.07): number {
  return 1 - Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * depth;
}
