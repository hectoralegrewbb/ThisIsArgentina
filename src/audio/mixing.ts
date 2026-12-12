/** Reglas de mezcla puras (sin Web Audio) para poder probarlas. */

export interface ViewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Spatial {
  /** -1 izquierda .. 1 derecha. */
  pan: number;
  /** 0..1 */
  gain: number;
}

/**
 * Lo que pasa en pantalla suena a pleno y se ubica a izquierda o derecha;
 * lo de fuera de cámara se escucha lejos, pero se escucha (te avisa que algo pasa).
 */
export function spatialize(point: { x: number; y: number }, view: ViewRect): Spatial {
  const halfW = Math.max(1, view.width / 2);
  const halfH = Math.max(1, view.height / 2);
  const dx = (point.x - (view.x + halfW)) / halfW;
  const dy = (point.y - (view.y + halfH)) / halfH;
  const pan = Math.max(-1, Math.min(1, dx)) * 0.6;
  const distance = Math.hypot(dx, dy);
  const gain = distance <= 1 ? 1 : Math.max(0.2, 1 / (1 + (distance - 1) * 1.6));
  return { pan, gain };
}

/**
 * Portero de voces: el mismo sonido no se repite antes de su separación mínima
 * y nunca suenan más de `maxVoices` a la vez (una batalla grande no satura).
 */
export class VoiceGate {
  private readonly lastAt = new Map<string, number>();
  private ends: number[] = [];

  constructor(private readonly maxVoices = 20) {}

  allow(id: string, nowMs: number, minGapMs: number): boolean {
    const last = this.lastAt.get(id);
    if (last !== undefined && nowMs - last < minGapMs) return false;
    this.ends = this.ends.filter((end) => end > nowMs);
    if (this.ends.length >= this.maxVoices) return false;
    this.lastAt.set(id, nowMs);
    return true;
  }

  /** Registra hasta cuándo suena la voz que se acaba de dejar pasar. */
  hold(untilMs: number): void {
    this.ends.push(untilMs);
  }

  get active(): number {
    return this.ends.length;
  }
}

/** Cambio de tono al azar en semitonos, como multiplicador de frecuencia. */
export const jitterPitch = (semitones: number, random: () => number = Math.random): number =>
  semitones > 0 ? 2 ** (((random() * 2 - 1) * semitones) / 12) : 1;

/** Volumen de usuario (0..1) a ganancia con curva perceptual. */
export const volumeCurve = (value: number): number => {
  const v = Math.max(0, Math.min(1, value));
  return v * v;
};
