import type { Team } from '../core/gameState';
import type { ArmyDeath } from '../world/army';
import type { PlacementWorld } from './placement';

/**
 * Lo que la escena le pide a quien lleva las reglas de la partida: la escaramuza con bases
 * (MatchDirector) o la misión por objetivos del modo historia (MissionDirector).
 */
export interface Director {
  update(deltaMs: number): void;
  onDeath(death: ArmyDeath): void;
  placementWorld(team: Team): PlacementWorld;
  /** Id del Centro de Mando ('' si la partida no tiene bases). */
  baseIdOf(team: Team): string;
  forceEnd(phase: 'won' | 'lost'): void;
  destroy(): void;
}
