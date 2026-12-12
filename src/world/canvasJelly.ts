/**
 * Gelatina del giro: estira y aplasta el canvas del juego (la cámara de Phaser solo escala parejo).
 * "windUp" se encoge hacia el lado del giro antes del corte; "wobble" rebota al volver.
 * Usa la API de animaciones del navegador, así no hace falta CSS y nunca queda un transform pegado.
 */
export type JellyPhase = 'windUp' | 'wobble';

const windUpKeys = (direction: 1 | -1): Keyframe[] => [
  { transform: 'scale(1, 1) skewX(0deg)' },
  { transform: `scale(0.9, 1.07) skewX(${direction * -3}deg)` },
];

const wobbleKeys = (direction: 1 | -1): Keyframe[] => [
  { transform: `scale(1.1, 0.9) skewX(${direction * 4}deg)`, offset: 0 },
  { transform: `scale(0.95, 1.06) skewX(${direction * -2}deg)`, offset: 0.3 },
  { transform: 'scale(1.03, 0.97) skewX(1deg)', offset: 0.55 },
  { transform: 'scale(0.99, 1.01) skewX(0deg)', offset: 0.78 },
  { transform: 'scale(1, 1) skewX(0deg)', offset: 1 },
];

export function jellyCanvas(canvas: HTMLCanvasElement | null | undefined, phase: JellyPhase, direction: 1 | -1, durationMs: number): void {
  if (!canvas || typeof canvas.animate !== 'function') return;
  canvas.getAnimations().forEach((animation) => animation.cancel());
  const keys = phase === 'windUp' ? windUpKeys(direction) : wobbleKeys(direction);
  canvas.animate(keys, {
    duration: durationMs,
    easing: phase === 'windUp' ? 'cubic-bezier(0.5, 0, 0.75, 0)' : 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: phase === 'windUp' ? 'forwards' : 'none',
  });
}
