import type { GridPoint } from '../maps/types';

/**
 * Escombros del capítulo 4 (Las 14 toneladas, GDD §7.6): el suelo cambia durante la misión. Los
 * adoquines se levantan y quedan montones que frenan a todos y protegen al que está adentro.
 * Es puro: la escena (`missionRubble.ts`) dibuja los montones y reparte los efectos.
 */
export const rubbleRules = {
  /** Multiplica la velocidad de los que caminan por encima. */
  slow: 0.7,
  /** Multiplica el daño que reciben los que están adentro (cubierta). */
  taken: 0.8,
  /** Segundos que tardan las piedras en caer y asentarse; hasta entonces no hacen nada. */
  fallSeconds: 0.9,
} as const;

export interface RubblePatch {
  id: number;
  center: GridPoint;
  radius: number;
  tag?: string;
  /** 0 recién lanzado, 1 asentado. */
  settle: number;
}

export type RubbleEvent = { type: 'landed'; patch: RubblePatch };

export class RubbleField {
  private readonly patches: RubblePatch[] = [];
  private nextId = 1;

  /** Agrega un montón; `falling` lo hace caer (pedrada) en vez de aparecer quieto. */
  add(center: GridPoint, radius: number, tag?: string, falling = false): RubblePatch {
    const patch: RubblePatch = { id: this.nextId++, center, radius: Math.max(0.5, radius), tag, settle: falling ? 0 : 1 };
    this.patches.push(patch);
    return patch;
  }

  /** Saca los montones con esas etiquetas y devuelve los que se fueron. */
  clear(tags: string[]): RubblePatch[] {
    const gone = this.patches.filter((patch) => patch.tag !== undefined && tags.includes(patch.tag));
    gone.forEach((patch) => this.patches.splice(this.patches.indexOf(patch), 1));
    return gone;
  }

  list(): readonly RubblePatch[] {
    return this.patches;
  }

  step(dt: number): RubbleEvent[] {
    const events: RubbleEvent[] = [];
    for (const patch of this.patches) {
      if (patch.settle >= 1) continue;
      patch.settle = Math.min(1, patch.settle + dt / rubbleRules.fallSeconds);
      if (patch.settle >= 1) events.push({ type: 'landed', patch });
    }
    return events;
  }

  /** Si ese lugar está sobre un montón asentado. */
  covers(pos: GridPoint): boolean {
    return this.patches.some((patch) => patch.settle >= 1 && Math.hypot(pos.col - patch.center.col, pos.row - patch.center.row) <= patch.radius);
  }
}
