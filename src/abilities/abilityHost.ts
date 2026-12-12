import type { Team } from '../core/gameState';
import type { GridPoint } from '../maps/types';
import type { CombatRole } from '../units/battleSim';
import type { BuffStat } from '../units/traits';

/** Para qué bando: el que lanza o su rival. */
export type Side = 'own' | 'foe';

/** Efecto visual que acompaña a una habilidad (la escena lo dibuja con su paleta). */
export type AbilityVisual = 'rally' | 'shield' | 'buff' | 'debuff' | 'economy' | 'sabotage' | 'convert' | 'strike' | 'reinforce';

/**
 * Lo que una habilidad puede hacer en la partida. Lo implementa el runtime de la partida;
 * los efectos solo hablan con esta interfaz, así se testean con un doble.
 */
export interface AbilityHost {
  readonly team: Team;
  /** Dónde está el ejército de quien lanza (selección del jugador o centro del ejército de la IA). */
  focus(): GridPoint;
  /** Unidades temporales junto al foco; `elite` multiplica vida y daño. */
  spawnTemporary(role: CombatRole, count: number, seconds: number, elite?: number): void;
  buffTeam(side: Side, stat: BuffStat, mult: number, seconds: number, source: string): void;
  /** Daño en área sobre el rival, con un pequeño retraso para que se vea la andanada. */
  strike(center: GridPoint, radius: number, amount: number, delayMs: number): void;
  /** Centro del grupo rival más denso cerca de un punto (o null si no hay nadie). */
  densestFoes(around: GridPoint, radius: number): GridPoint | null;
  /** Edificio rival más cercano; `withBase` incluye el Centro de Mando. */
  nearestFoeStructure(from: GridPoint, withBase: boolean): { id: string; isBase: boolean } | null;
  disableStructure(id: string, seconds: number): void;
  convertStructure(id: string, seconds: number): void;
  /** Barricada entre el foco y el rival. Devuelve si pudo levantarla. */
  barricade(seconds: number): boolean;
  pauseProduction(side: Side, seconds: number): void;
  discount(scale: number, seconds: number): void;
  boostIncome(mult: number, seconds: number): void;
  grantInfluence(amount: number): void;
  /** Saca Influencia al rival (lo que tenga) y la suma a quien lanza. */
  stealInfluence(amount: number): number;
  visual(kind: AbilityVisual, at?: GridPoint): void;
  announce(text: string, tone: 'good' | 'bad'): void;
}
