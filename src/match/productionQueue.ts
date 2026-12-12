import type { TroopKind } from '../units/troops';
import { matchRules } from './rules';

interface QueueItem {
  kind: TroopKind;
  duration: number;
}

/** Cola de producción del Centro de Mando: de a una unidad, en orden. */
export class ProductionQueue {
  private items: QueueItem[] = [];
  private elapsed = 0;

  get kinds(): TroopKind[] {
    return this.items.map((item) => item.kind);
  }

  get length(): number {
    return this.items.length;
  }

  /** 0..1 de la unidad que se está haciendo. */
  get progress(): number {
    const current = this.items[0];
    return current ? Math.min(1, this.elapsed / current.duration) : 0;
  }

  isFull(): boolean {
    return this.items.length >= matchRules.queueLimit;
  }

  enqueue(kind: TroopKind, durationSeconds: number): boolean {
    if (this.isFull()) return false;
    this.items.push({ kind, duration: Math.max(0.1, durationSeconds) });
    return true;
  }

  /** Avanza y devuelve las unidades terminadas. `speed` acelera (edificios, mejoras). */
  step(dt: number, speed = 1): TroopKind[] {
    const done: TroopKind[] = [];
    let budget = dt * speed;
    while (this.items.length && budget > 0) {
      const current = this.items[0];
      const left = current.duration - this.elapsed;
      if (budget < left) {
        this.elapsed += budget;
        break;
      }
      budget -= left;
      done.push(current.kind);
      this.items.shift();
      this.elapsed = 0;
    }
    return done;
  }

  clear(): void {
    this.items = [];
    this.elapsed = 0;
  }
}
