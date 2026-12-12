import type { AbilityDef, FactionId } from '../factions';
import type { TargetedOrderKind } from '../units/orders';
import type { UnitRole } from '../units/types';
import { computeLevel } from './progression';
import type { Preferences } from './preferences';

export type Team = 'player' | 'enemy';

/** Foto de una unidad seleccionada para el HUD (la escena la refresca mientras pelea). */
export interface SelectedUnit {
  id: string;
  defId: string;
  team: Team;
  role: UnitRole;
  hpRatio: number;
  /** Qué está haciendo, en palabras ("Patrullando"). */
  status: string;
}

/** Posiciones normalizadas 0..1 en espacio de grilla, para el minimapa. */
export interface MinimapSnapshot {
  units: Array<{ u: number; v: number; team: Team }>;
  points: Array<{ u: number; v: number; owner: Team | null }>;
  /** Las 4 esquinas de lo que ve la cámara, en grilla normalizada. */
  view: Array<{ u: number; v: number }>;
}

export interface GameState {
  factionId: FactionId;
  gold: number;
  influence: number;
  influenceTotal: number;
  controlledPoints: number;
  level: number;
  population: number;
  populationCap: number;
  selection: SelectedUnit[];
  /** Orden elegida en el HUD que espera un clic/toque en el mapa. */
  pendingOrder: TargetedOrderKind | null;
  abilityReadyAt: [number, number, number];
  hudCollapsed: boolean;
  joystick: { x: number; y: number };
  minimap: MinimapSnapshot;
  preferences: Preferences;
}

export function createInitialState(factionId: FactionId, preferences: Preferences): GameState {
  return {
    factionId,
    gold: 200,
    influence: 0,
    influenceTotal: 0,
    // M0: arrancamos controlando 2 puntos para poder mostrar la progresión N1–N3.
    controlledPoints: 2,
    level: 0,
    population: 0,
    populationCap: 20,
    selection: [],
    pendingOrder: null,
    abilityReadyAt: [0, 0, 0],
    hudCollapsed: false,
    joystick: { x: 0, y: 0 },
    minimap: { units: [], points: [], view: [] },
    preferences,
  };
}

/** Unidades propias seleccionadas (las únicas que reciben órdenes). */
export const commandable = (state: GameState): SelectedUnit[] =>
  state.selection.filter((unit) => unit.team === 'player' && unit.role !== 'structure');

/** ¿Cambió qué está seleccionado (no solo su vida o su estado)? */
export const sameSelectionIds = (a: SelectedUnit[], b: SelectedUnit[]): boolean =>
  a.length === b.length && a.every((unit, i) => unit.id === b[i].id);

export function applyResourceGain(state: GameState, gold: number, influence: number): Partial<GameState> {
  const influenceTotal = state.influenceTotal + Math.max(0, influence);
  return {
    gold: state.gold + gold,
    influence: state.influence + influence,
    influenceTotal,
    level: computeLevel(influenceTotal, state.controlledPoints),
  };
}

export function applySpend(state: GameState, gold: number): Partial<GameState> | null {
  if (gold < 0 || state.gold < gold) return null;
  return { gold: state.gold - gold };
}

export type AbilityStatus = 'locked' | 'cooldown' | 'ready';

export function abilityStatus(state: GameState, ability: AbilityDef, slot: number, now: number): AbilityStatus {
  if (state.level < ability.level) return 'locked';
  return now < state.abilityReadyAt[slot] ? 'cooldown' : 'ready';
}

/** 0 = listo, 1 = recién lanzado. */
export function cooldownRatio(state: GameState, ability: AbilityDef, slot: number, now: number): number {
  const remaining = state.abilityReadyAt[slot] - now;
  return remaining <= 0 ? 0 : Math.min(1, remaining / ability.cooldownMs);
}

export function applyAbilityCast(state: GameState, ability: AbilityDef, slot: number, now: number): Partial<GameState> | null {
  if (abilityStatus(state, ability, slot, now) !== 'ready') return null;
  const abilityReadyAt = [...state.abilityReadyAt] as GameState['abilityReadyAt'];
  abilityReadyAt[slot] = now + ability.cooldownMs;
  return { abilityReadyAt };
}
