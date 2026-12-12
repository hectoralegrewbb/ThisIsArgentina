/**
 * Tropas quietas: cuenta cuánto lleva cada unidad sin órdenes ni pelea.
 * Las que pasan el umbral se ofrecen al jugador para mandarlas a hacer algo.
 */
export class IdleWatch {
  private readonly since = new Map<string, number>();

  constructor(private readonly idleAfterMs = 20000) {}

  /** Recibe las que hoy están quietas y devuelve las que ya llevan demasiado así. */
  update(idleIds: string[], nowMs: number): string[] {
    const current = new Set(idleIds);
    [...this.since.keys()].forEach((id) => {
      if (!current.has(id)) this.since.delete(id);
    });
    idleIds.forEach((id) => {
      if (!this.since.has(id)) this.since.set(id, nowMs);
    });
    return idleIds.filter((id) => nowMs - (this.since.get(id) ?? nowMs) >= this.idleAfterMs);
  }
}

/** ¿Cambió la lista? (para no tocar el estado si es la misma). */
export const sameIds = (a: string[], b: string[]): boolean => a.length === b.length && a.every((id, i) => id === b[i]);
