import type { GridPoint } from '../maps/types';
import type { Team } from '../core/gameState';
import type { RelicKind } from './relics';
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
  /** Recolectables en el mapa, para el minimapa (las misiones no tienen). */
  relicMarks(): Array<{ pos: GridPoint; carried: boolean }>;
  relicStats(): { onMap: number; carried: number; delivered: Record<Team, number> };
  /** Modo de prueba: pone un recolectable junto a una tropa del jugador. */
  debugRelic(kind: RelicKind): boolean;
  destroy(): void;
}
