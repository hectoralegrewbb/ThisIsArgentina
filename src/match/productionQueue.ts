import type { CombatRole } from '../units/battleSim';
import { matchRules } from './rules';

interface QueueItem {
  role: CombatRole;
  duration: number;
}

/** Cola de producción del Centro de Mando: de a una unidad, en orden. */
export class ProductionQueue {
  private items: QueueItem[] = [];
  private elapsed = 0;

  get roles(): CombatRole[] {
    return this.items.map((item) => item.role);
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

  enqueue(role: CombatRole, durationSeconds: number): boolean {
    if (this.isFull()) return false;
    this.items.push({ role, duration: Math.max(0.1, durationSeconds) });
    return true;
  }

  /** Avanza y devuelve las unidades terminadas. `speed` acelera (edificios, mejoras). */
  step(dt: number, speed = 1): CombatRole[] {
    const done: CombatRole[] = [];
    let budget = dt * speed;
    while (this.items.length && budget > 0) {
      const current = this.items[0];
      const left = current.duration - this.elapsed;
      if (budget < left) {
        this.elapsed += budget;
        break;
      }
      budget -= left;
      done.push(current.role);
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
