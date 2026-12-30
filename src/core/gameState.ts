import { basePopulationCap, noUpgrades, type OwnedUpgrades } from '../match/shop';
import type { AbilityDef, FactionId } from '../factions';
import type { Difficulty } from '../match/rules';
import { matchRules } from '../match/rules';
import type { TroopKind } from '../units/troops';
import type { TargetedOrderKind } from '../units/orders';
import type { UnitRole } from '../units/types';
import type { MissionSnapshot } from '../story/missionRunner';
import type { SideGoalSnapshot } from '../story/sideGoals';
import { computeLevel } from './progression';
import type { Preferences } from './preferences';

import { getMode, type MatchMode, type Team } from './teams';
import type { ExtraSeats } from './seats';
export type { Team } from './teams';

/** Foto de una unidad seleccionada para el HUD (la escena la refresca mientras pelea). */
export interface SelectedUnit {
  id: string;
  defId: string;
  team: Team;
  role: UnitRole;
  hpRatio: number;
  /** Qué está haciendo, en palabras ("Patrullando"). */
  status: string;
  /** Solo edificios: si ya está terminado (false = en obra). */
  built?: boolean;
}

/** Posiciones normalizadas 0..1 en espacio de grilla, para el minimapa. */
export interface MinimapSnapshot {
  units: Array<{ u: number; v: number; team: Team }>;
  points: Array<{ u: number; v: number; owner: Team | null }>;
  /** Las 4 esquinas de lo que ve la cámara, en grilla normalizada. */
  view: Array<{ u: number; v: number }>;
  /** Dónde te están pegando (life 1 recién, 0 a punto de irse). */
  pings: Array<{ u: number; v: number; life: number }>;
  /** Recolectables: tirados o viajando con alguien. */
  relics: Array<{ u: number; v: number; carried: boolean }>;
}

/** setup: eligiendo facciones; playing: en partida; won/lost: pantalla final. */
export type MatchPhase = 'setup' | 'playing' | 'won' | 'lost';
export type EndPhase = 'won' | 'lost';
export type MatchReason = 'base' | 'objective';

export interface MatchStats {
  kills: number;
  losses: number;
  produced: number;
  captured: number;
  built: number;
  destroyed: number;
  /** Modo historia: ayudas encontradas (curas, hospital, credenciales). */
  specials: number;
}

/** Foto de la partida para el HUD (la escena la refresca). */
export interface MatchSnapshot {
  phase: MatchPhase;
  reason: MatchReason | null;
  /** Segundos de juego. */
  elapsed: number;
  difficulty: Difficulty;
  objective: { holder: Team | null; ratio: number };
  /** Vida de cada Centro de Mando en juego (0..1). */
  bases: Partial<Record<Team, number>>;
  stats: MatchStats;
}

/** Modo colocación: el jugador elige dónde levantar un edificio. */
export interface PlacementSnapshot {
  /** Qué se va a construir (hoy: el edificio de facción). */
  buildingId: string;
  /** ¿Hay un lugar marcado en el mapa? */
  hasSpot: boolean;
  /** ¿El lugar marcado sirve? */
  valid: boolean;
  /** Por qué no sirve, en palabras. */
  problem: string | null;
}

export interface ProductionSnapshot {
  queue: TroopKind[];
  /** 0..1 de la primera de la cola. */
  progress: number;
  /** Cuántos edificios más se pueden levantar (máximo por partida menos los que hay). */
  buildSlotsFree: number;
  /** Frenada por una Huelga o un Sabotaje rival. */
  paused: boolean;
}

export interface GameState {
  /** Mapa de la partida (id de src/maps). */
  mapId: string;
  factionId: FactionId;
  enemyFactionId: FactionId;
  /** Líder elegido por el jugador y el que le tocó al rival (ids de la facción). */
  leaderId: string;
  enemyLeaderId: string;
  /** Modo de partida (1 vs 1, 2 vs 2, todos contra todos…). */
  mode: MatchMode;
  /** Bots de los asientos extra ('third', 'fourth') en los modos de varios bandos. */
  seats: ExtraSeats;
  /** Capítulo del modo historia en juego (null: partida rápida). */
  chapterId: string | null;
  /** Por dónde entró a la misión (id de `campaign/routes.ts`; null: la del guion). */
  routeId: string | null;
  /** Día del desafío diario en juego ("AAAA-MM-DD"; null: partida común). */
  dailyKey: string | null;
  /** Influencia gastable (GDD: es el recurso de coste). */
  influence: number;
  influenceTotal: number;
  controlledPoints: number;
  level: number;
  population: number;
  populationCap: number;
  selection: SelectedUnit[];
  /** Orden elegida en el HUD que espera un clic/toque en el mapa. */
  pendingOrder: TargetedOrderKind | null;
  /** Táctil: el próximo arrastre de un dedo dibuja la caja de selección en vez de mover la cámara. */
  areaSelect: boolean;
  abilityReadyAt: [number, number, number];
  hudCollapsed: boolean;
  joystick: { x: number; y: number };
  minimap: MinimapSnapshot;
  /** Tropas propias que llevan rato sin órdenes. */
  idleUnits: string[];
  /** Recuadro que sigue a un grupo mandado lejos (null = cerrado). */
  follow: FollowView | null;
  /** Giro de la vista en cuartos de vuelta (0..3); la simulación no gira. */
  viewQuarter: number;
  preferences: Preferences;
  match: MatchSnapshot;
  production: ProductionSnapshot;
  /** 1 normal; menos con Ajuste (descuento temporal en producir y construir). */
  costScale: number;
  /** 1 normal; menos con líderes y edificios que aceleran las habilidades. */
  cooldownScale: number;
  /** Mejoras compradas en la tienda (nivel de cada una). */
  upgrades: OwnedUpgrades;
  /** Panel de la tienda abierto. */
  shopOpen: boolean;
  /** Bandeja de producción abierta (el toque que la cierra no le da órdenes a nadie). */
  trayOpen: boolean;
  /** Ficha de papel de la tropa elegida abierta. */
  sheetOpen: boolean;
  /** Un menú tapa toda la pantalla: la plaza de atrás no se ve, así que no se dibuja. */
  curtain: boolean;
  /** Partida en pausa (el mundo, la IA y las recargas se congelan). */
  paused: boolean;
  /** Eligiendo dónde construir (null = no). */
  placing: PlacementSnapshot | null;
  /** Misión por objetivos en juego: paso actual y qué falta (null = partida con bases). */
  mission: MissionSnapshot | null;
  /** Changas de la misión, en orden (vacío si no hay). */
  sideGoals: SideGoalSnapshot[];
}

/**
 * Recuadro de seguimiento: muestra a las tropas `ids` o, después de intercambiar las vistas,
 * el lugar donde estaba la cámara. Fijado no se cierra solo.
 */
export interface FollowView {
  ids: string[];
  pinned: boolean;
  showing: 'troops' | 'spot';
}

export const emptyStats = (): MatchStats => ({ kills: 0, losses: 0, produced: 0, captured: 0, built: 0, destroyed: 0, specials: 0 });

export interface MatchSetup {
  difficulty?: Difficulty;
  enemyFactionId?: FactionId;
  phase?: MatchPhase;
  mapId?: string;
  leaderId?: string;
  enemyLeaderId?: string;
  mode?: MatchMode;
  seats?: ExtraSeats;
  chapterId?: string | null;
  routeId?: string | null;
  dailyKey?: string | null;
}

export function createInitialState(factionId: FactionId, preferences: Preferences, setup: MatchSetup = {}): GameState {
  const { difficulty = 'normal', enemyFactionId = 'derecha', phase = 'playing', mapId = 'plazaDeMayo', leaderId = '', enemyLeaderId = '', mode = 'duel', seats = {}, chapterId = null, routeId = null, dailyKey = null } = setup;
  return {
    mapId,
    factionId,
    enemyFactionId,
    leaderId,
    enemyLeaderId,
    mode,
    seats,
    chapterId,
    routeId,
    dailyKey,
    influence: matchRules.startingInfluence,
    influenceTotal: 0,
    controlledPoints: 0,
    level: 0,
    population: 0,
    populationCap: basePopulationCap,
    selection: [],
    pendingOrder: null,
    areaSelect: false,
    abilityReadyAt: [0, 0, 0],
    hudCollapsed: false,
    joystick: { x: 0, y: 0 },
    minimap: { units: [], points: [], view: [], pings: [], relics: [] },
    idleUnits: [],
    follow: null,
    viewQuarter: 0,
    preferences,
    match: {
      phase,
      reason: null,
      elapsed: 0,
      difficulty,
      objective: { holder: null, ratio: 0 },
      bases: Object.fromEntries(getMode(mode).seats.map((team) => [team, 1])),
      stats: emptyStats(),
    },
    production: { queue: [], progress: 0, buildSlotsFree: 0, paused: false },
    costScale: 1,
    cooldownScale: 1,
    upgrades: noUpgrades(),
    shopOpen: false,
    trayOpen: false,
    sheetOpen: false,
    curtain: false,
    paused: false,
    placing: null,
    mission: null,
    sideGoals: [],
  };
}

/** Lo que cuesta hoy algo de lista, con el descuento que haya. */
export const priceOf = (state: GameState, cost: number): number => Math.round(cost * state.costScale);

/** En partida (aunque esté en pausa). */
export const inMatch = (state: GameState): boolean => state.match.phase === 'playing';

/** En partida y corriendo: lo único que deja producir, ordenar y avanzar el mundo. */
export const isPlaying = (state: GameState): boolean => inMatch(state) && !state.paused;

/** Unidades propias seleccionadas (las únicas que reciben órdenes). */
export const commandable = (state: GameState): SelectedUnit[] =>
  state.selection.filter((unit) => unit.team === 'player' && unit.role !== 'structure');

/** ¿Cambió qué está seleccionado (no solo su vida o su estado)? */
export const sameSelectionIds = (a: SelectedUnit[], b: SelectedUnit[]): boolean =>
  a.length === b.length && a.every((unit, i) => unit.id === b[i].id);

/** El nivel alcanzado no se pierde si después caen puntos: perder no castiga dos veces. */
const nextLevel = (state: GameState, influenceTotal: number, controlledPoints: number): number =>
  Math.max(state.level, computeLevel(influenceTotal, controlledPoints));

export function applyResourceGain(state: GameState, influence: number): Partial<GameState> {
  const influenceTotal = state.influenceTotal + Math.max(0, influence);
  return {
    influence: state.influence + influence,
    influenceTotal,
    level: nextLevel(state, influenceTotal, state.controlledPoints),
  };
}

export function applyControlledPoints(state: GameState, controlledPoints: number): Partial<GameState> {
  return { controlledPoints, level: nextLevel(state, state.influenceTotal, controlledPoints) };
}

export function applySpend(state: GameState, cost: number): Partial<GameState> | null {
  if (cost < 0 || state.influence < cost) return null;
  return { influence: state.influence - cost };
}

export type AbilityStatus = 'locked' | 'cooldown' | 'ready';

export function abilityStatus(state: GameState, ability: AbilityDef, slot: number, now: number): AbilityStatus {
  if (state.level < ability.level) return 'locked';
  return now < state.abilityReadyAt[slot] ? 'cooldown' : 'ready';
}

/** 0 = listo, 1 = recién lanzado. */
export function cooldownRatio(state: GameState, ability: AbilityDef, slot: number, now: number): number {
  const remaining = state.abilityReadyAt[slot] - now;
  return remaining <= 0 ? 0 : Math.min(1, remaining / (ability.cooldownMs * state.cooldownScale));
}

export function applyAbilityCast(state: GameState, ability: AbilityDef, slot: number, now: number): Partial<GameState> | null {
  if (abilityStatus(state, ability, slot, now) !== 'ready') return null;
  const abilityReadyAt = [...state.abilityReadyAt] as GameState['abilityReadyAt'];
  abilityReadyAt[slot] = now + ability.cooldownMs * state.cooldownScale;
  return { abilityReadyAt };
}
