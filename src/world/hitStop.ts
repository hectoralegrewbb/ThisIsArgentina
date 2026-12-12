/**
 * Pausa de impacto: el mundo se congela unos milisegundos cuando pasa algo fuerte
 * (un vehículo que explota, un edificio que cae, una habilidad N3). Le da peso al golpe.
 * Tiene enfriamiento para que una batalla grande no se sienta trabada.
 */
export class HitStop {
  private until = 0;
  private readyAt = 0;

  constructor(private readonly cooldownMs = 400) {}

  /** Devuelve true si la pausa arrancó. */
  trigger(nowMs: number, durationMs: number): boolean {
    if (durationMs <= 0 || nowMs < this.readyAt) return false;
    this.until = nowMs + durationMs;
    this.readyAt = this.until + this.cooldownMs;
    return true;
  }

  isFrozen(nowMs: number): boolean {
    return nowMs < this.until;
  }
}

/** Cuánto dura cada impacto fuerte, en ms. */
export const hitStopMs = { vehicleDeath: 55, collapse: 70, ultimate: 80 } as const;
