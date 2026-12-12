import type { Team } from '../core/gameState';

/** Lo que se puede tocar en el mapa: una unidad o un edificio. */
export interface WorldEntity {
  readonly unitId: string;
  readonly defId: string;
  readonly team: Team;
  readonly isStructure: boolean;
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly active: boolean;
  readonly bodyCenter: { x: number; y: number };
  hitTest(worldX: number, worldY: number, slop?: number): boolean;
  markTargeted(): void;
  setSelected(selected: boolean): void;
  hit(hpRatio: number): void;
}
