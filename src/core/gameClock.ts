/**
 * Reloj de partida en ms que se frena con la pausa: las recargas de habilidades
 * y el HUD lo usan para que pausar no regale (ni robe) tiempo.
 */
export class GameClock {
  private pausedAt: number | null = null;
  private pausedTotal = 0;

  constructor(private readonly source: () => number = () => performance.now()) {}

  now(): number {
    const raw = this.pausedAt ?? this.source();
    return raw - this.pausedTotal;
  }

  pause(): void {
    if (this.pausedAt === null) this.pausedAt = this.source();
  }

  resume(): void {
    if (this.pausedAt === null) return;
    this.pausedTotal += this.source() - this.pausedAt;
    this.pausedAt = null;
  }

  get paused(): boolean {
    return this.pausedAt !== null;
  }
}
