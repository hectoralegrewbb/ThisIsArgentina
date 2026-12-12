import type { Team } from '../core/gameState';
import type { TroopKind } from '../units/troops';

/**
 * Misiones por objetivos (GDD §7): tropas fijas, pasos en orden y eventos con diálogo y
 * refuerzos, al estilo de las campañas de Age of Empires, Warcraft III o Company of Heroes.
 * Todo es dato: el guion de cada capítulo se escribe acá sin tocar el motor.
 */

/** Una línea de diálogo: quién habla (personaje parodia, nunca un nombre real) y qué dice. */
export interface StoryLine {
  speaker: string;
  icon: string;
  text: string;
}

/**
 * Lugar del mapa. Las coordenadas normalizadas (0..1 de ancho y alto) y los nombres de
 * puntos aguantan que un mapa cambie de tamaño; al resolverse caen en la casilla libre más cercana.
 */
export type MissionAnchor =
  | { u: number; v: number }
  | { point: string }
  | { objective: true }
  | { rally: Team };

export interface MissionTroops {
  kind: TroopKind;
  count: number;
}

/**
 * Qué hace una escuadra al aparecer:
 * - hold: se planta y no persigue (cordón, barricada).
 * - guard: cuida la zona y vuelve a su lugar.
 * - patrol: va y vuelve hasta `to`.
 * - advance: avanza atacando hasta `to` (oleada).
 */
export type SquadStance = 'hold' | 'guard' | 'patrol' | 'advance';

/**
 * Tropa con nombre y números propios: un personaje (Rulo), la montada o los caceroleros.
 * `support`: no pelea (daño 0) y le da velocidad y moral a los compañeros de alrededor.
 */
export interface SquadUnit {
  name: string;
  hp?: number;
  dmg?: number;
  speed?: number;
  support?: boolean;
  /** Lo que se lee en su ficha (su personalidad en una línea). */
  passive?: string;
}

/** Equipo especial de una escuadra: el hidrante moja y empuja a los que tiene adelante. */
export type SquadGear = 'hydrant';

export interface MissionSquad {
  at: MissionAnchor;
  troops: MissionTroops[];
  stance?: SquadStance;
  to?: MissionAnchor;
  /** Etiqueta para objetivos (destruir, escoltar). */
  tag?: string;
  /** Multiplica vida y daño (1 = normal). */
  elite?: number;
  unit?: SquadUnit;
  gear?: SquadGear;
}

/**
 * Gente suelta que se suma cuando una tropa propia pasa cerca: vecinos, columnas, caceroleros.
 * La tropa crece reclutando en vez de producir.
 */
export interface MissionRecruit {
  at: MissionAnchor;
  troops: MissionTroops[];
  tag?: string;
  unit?: SquadUnit;
  /** Lo que dicen al sumarse. */
  say?: StoryLine[];
  /** Casillas a las que hay que acercarse (por defecto 2,5). */
  radius?: number;
}

/**
 * Cosas del lugar que cambian cómo se juega:
 * - gas: nube que frena a la tropa propia; con `on`/`off` aparece y se va (segundos), así se cruza a tiempo.
 * - cover: colectivo cruzado que corta el paso y protege a los que se arriman (reciben menos daño).
 */
export type MissionHazard =
  | { kind: 'gas'; at: MissionAnchor; radius: number; on?: number; off?: number; tag?: string }
  | { kind: 'cover'; at: MissionAnchor; tag?: string };

/** Estructura fija del guion (vallado, puesto, camión): no dispara y corta el paso. */
export interface MissionStructure {
  team: Team;
  at: MissionAnchor;
  name: string;
  hp: number;
  /** Dibujo: barricada (por defecto) o uno de los tres edificios de la facción (0..2). */
  art?: 'barricade' | 0 | 1 | 2;
  tag?: string;
}

/** Lo que hay que hacer en un paso. Radios en casillas, tiempos en segundos. */
export type MissionObjective =
  | { kind: 'reach'; at: MissionAnchor; radius?: number }
  | { kind: 'hold'; at: MissionAnchor; seconds: number; radius?: number }
  | { kind: 'destroy'; tag: string }
  | { kind: 'defeat'; count: number }
  | { kind: 'survive'; seconds: number }
  /** Llevar a los de esa etiqueta hasta un lugar; alcanza con `share` (0..1, por defecto todos). */
  | { kind: 'escort'; tag: string; at: MissionAnchor; radius?: number; share?: number }
  /** Sumar `count` grupos de reclutas (con esa etiqueta, si se pasa). */
  | { kind: 'recruit'; count: number; tag?: string }
  /** Tener todos los lugares a la vez, sin rivales adentro, durante `seconds`. */
  | { kind: 'holdAll'; at: MissionAnchor[]; seconds: number; radius?: number };

/** Lo que pasa al empezar o terminar un paso. */
export interface MissionEvent {
  say?: StoryLine[];
  /** Tropas que entran en escena (refuerzos propios u oleadas rivales). */
  squads?: Array<MissionSquad & { team: Team }>;
  structures?: MissionStructure[];
  recruits?: MissionRecruit[];
  hazards?: MissionHazard[];
  /** Saca los peligros con esas etiquetas (el gas se disipa, el colectivo arranca). */
  clear?: string[];
  /** Aviso corto en pantalla. */
  alert?: string;
}

/** Algo que pasa a los `after` segundos de empezado un paso (oleadas). */
export interface MissionWave {
  after: number;
  event: MissionEvent;
}

export interface MissionStep {
  /** Título corto en el panel de objetivo ("Cruzá el puente"). */
  title: string;
  /** Qué hacer, en una línea; {n} se reemplaza por lo que falta. */
  hint: string;
  objective: MissionObjective;
  onStart?: MissionEvent;
  onDone?: MissionEvent;
  waves?: MissionWave[];
}

/** Cierre fijo después del último paso: la escena se cuenta sola antes de la pantalla final. */
export type MissionFinale = 'helicopter';

export interface MissionScript {
  /** Nivel fijo de la facción: abre las habilidades que la misión quiere enseñar. */
  level: number;
  player: MissionSquad[];
  enemy: MissionSquad[];
  structures?: MissionStructure[];
  recruits?: MissionRecruit[];
  hazards?: MissionHazard[];
  steps: MissionStep[];
  /** Si se pasa, se pierde (segundos). */
  timeLimit?: number;
  finale?: MissionFinale;
  /** Lo que se dice en cada momento del cierre. */
  finaleLines?: Partial<Record<FinaleMoment, StoryLine[]>>;
}

export type FinaleMoment = 'rotor' | 'liftoff' | 'gone';

/** Radios por defecto (casillas). */
export const defaultReachRadius = 2;
export const defaultHoldRadius = 2.5;
export const defaultRecruitRadius = 2.5;

/** Cantidad total de tropas de una escuadra. */
export const squadSize = (squad: Pick<MissionSquad, 'troops'>): number => squad.troops.reduce((sum, troop) => sum + troop.count, 0);
