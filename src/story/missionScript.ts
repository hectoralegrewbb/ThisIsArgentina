import type { Team } from '../core/gameState';
import type { PropKind } from '../maps/types';
import type { MissionArt } from '../units/customUnits';
import type { FactionId } from '../factions/types';
import type { HeroId } from '../world/pixel/heroLooks';
import type { TroopKind } from '../units/troops';
import type { CureKind } from './cureField';
import type { AlarmRules } from './alarmMeter';
import type { CutKind, CutRules } from './cutLedger';
import type { PriceRules } from './priceMeter';
import type { SideGoal } from './sideGoals';

/** Retrato del que habla: un héroe del modo historia o un líder de facción, siempre en pixel art. */
export type SpeakerIcon = `hero:${HeroId}` | `leader:${FactionId}:${string}`;

/**
 * Misiones por objetivos (GDD §7): tropas fijas, pasos en orden y eventos con diálogo y
 * refuerzos, al estilo de las campañas de Age of Empires, Warcraft III o Company of Heroes.
 * Todo es dato: el guion de cada capítulo se escribe acá sin tocar el motor.
 */

/** Una línea de diálogo: quién habla (personaje parodia, nunca un nombre real) y qué dice. */
export interface StoryLine {
  speaker: string;
  icon: SpeakerIcon;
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
 * `support`: no pelea (daño 0) y le da velocidad y moral a los compañeros de alrededor;
 * con 'heal' (la Tía Pocha y su olla) cura de a poco a los de al lado.
 */
export interface SquadUnit {
  name: string;
  hp?: number;
  dmg?: number;
  speed?: number;
  support?: boolean | 'heal';
  /** Lo que se lee en su ficha (su personalidad en una línea). */
  passive?: string;
  /** Dibujo propio de misión en lugar del de la tropa (el tractor, el caballo de la Montada). */
  art?: MissionArt;
  /** Protagonista con dibujo propio, de su facción y solo del modo historia (Rulo, la Tía Pocha). */
  hero?: HeroId;
}

/**
 * Equipo especial de una escuadra: el hidrante moja y empuja a los que tiene adelante; la
 * remarcadora le pega etiquetas a tus tropas y les cambia los números un rato; el tractor es una
 * barricada que se maneja (los suyos de al lado reciben menos daño y el barro no lo frena); la
 * retención se queda con una parte del daño de los rivales que tiene cerca.
 */
export type SquadGear = 'hydrant' | 'labeler' | 'tractor' | 'retainer';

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
  /** Guardia de infiltración: mira en un cono y, si te ve, sube la alarma. */
  watch?: boolean;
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
 * - heal: olla popular: cura de a poco a la tropa propia de alrededor (`perSecond`, fracción de la vida).
 * - mud: barro del camino de tierra: frena a todos, de los dos bandos, salvo a los tractores.
 * - cure: curas con cosas nuestras (hospital público, kiosco, milanesa, choripán; ver `cureField.ts`).
 * - rubble: adoquines levantados (capítulo 4): frenan y cubren a los de los dos bandos; si llega en
 *   un evento, cae como pedrada (ver `rubbleField.ts`).
 * - pass: credencial de "amigo" tirada en el piso (capítulo 5): la tropa que la levanta hace que
 *   los guardias no vean a nadie esos segundos.
 * - crowd: amontonamiento del festejo (capítulo 7): frena y cansa a la tropa propia; quedarse
 *   cantando adentro `seconds` hace que la gente se corra (ver `crowdMeter.ts`).
 */
export type MissionHazard =
  | { kind: 'gas'; at: MissionAnchor; radius: number; on?: number; off?: number; tag?: string }
  | { kind: 'cover'; at: MissionAnchor; tag?: string }
  | { kind: 'heal'; at: MissionAnchor; radius: number; perSecond: number; tag?: string }
  | { kind: 'mud'; at: MissionAnchor; radius: number; tag?: string }
  | { kind: 'cure'; cure: CureKind; at: MissionAnchor; tag?: string }
  | { kind: 'rubble'; at: MissionAnchor; radius: number; tag?: string }
  | { kind: 'pass'; at: MissionAnchor; seconds: number; tag?: string }
  | { kind: 'crowd'; at: MissionAnchor; radius: number; seconds?: number; tag?: string };

/** Estructura fija del guion (vallado, puesto, camión): no dispara y corta el paso. */
export interface MissionStructure {
  team: Team;
  at: MissionAnchor;
  name: string;
  hp: number;
  /** Dibujo: barricada (por defecto), uno de los tres edificios de la facción (0..2) o un prop suelto. */
  art?: 'barricade' | 0 | 1 | 2 | { prop: PropKind };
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
  | { kind: 'holdAll'; at: MissionAnchor[]; seconds: number; radius?: number }
  /** Pasar por todos los lugares, en cualquier orden (juntar ingredientes, tomar los súper). */
  | { kind: 'collect'; at: MissionAnchor[]; radius?: number }
  /** Recuperar ministerios (de `cuts.offices`): `count` en total en la misión. */
  | { kind: 'offices'; count: number }
  /** Abrir paso entre la gente: `count` amontonamientos abiertos desde que empieza el paso. */
  | { kind: 'cheer'; count: number };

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
  /** Congela los precios esos segundos; Infinity los para hasta el final. */
  freezePrices?: number;
  /** Abre (saca) las estructuras con esas etiquetas: la Enfermera abre la puerta. */
  open?: string[];
  /** Recortes en el acto (las fases del jefe). */
  cut?: CutKind[];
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
  /**
   * Refuerzos propios mientras dura el paso: cada `every` segundos baja a ayudar `event`
   * (vecinos, compañeras), hasta `max` veces. Así perder tropas en una espera larga no es injusto.
   */
  reinforce?: { every: number; max: number; event: MissionEvent };
}

/**
 * Cierre fijo después del último paso: la escena se cuenta sola antes de la pantalla final.
 * - helicopter: el que se va por el techo (capítulo 1).
 * - party: todos los personajes de la campaña salen a saludar con papelitos (capítulo 7).
 */
export type MissionFinale = 'helicopter' | 'party';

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
  /**
   * Precios en vivo: el cartel remarca solo y, si llega al límite, se pierde. Con `stores`, cada
   * súper tomado (tropa propia y nadie rival) frena la suba; con todos tomados no se mueve.
   */
  prices?: PriceRules & { stores?: MissionAnchor[]; storeRadius?: number };
  /**
   * Infiltración: los guardias (`watch`) suben la alarma si te ven. Cuando suena pasa `onTrip`
   * (refuerzos, aviso) y los guardias salen a buscarte; con `tripsToLose`, a la tercera se pierde.
   */
  alarm?: AlarmRules & { onTrip?: MissionEvent; tripsToLose?: number };
  /**
   * Recortes: cada `every` segundos se corta algo de la tropa propia (velocidad, daño,
   * protección). Cada ministerio de `offices` que se toma `officeSeconds` devuelve lo último.
   */
  cuts?: CutRules & { offices?: MissionAnchor[]; officeRadius?: number; officeSeconds?: number };
  /** Changas: objetivos secundarios que pagan en el acto y dejan favores (ver `sideGoals.ts`). */
  sideGoals?: SideGoal[];
  finale?: MissionFinale;
  /** Cierre "party": quiénes salen a saludar y dónde (por defecto, donde está la tropa). */
  finaleHeroes?: HeroId[];
  finaleAt?: MissionAnchor;
  /** Lo que se dice en cada momento del cierre. */
  finaleLines?: Partial<Record<FinaleMoment, StoryLine[]>>;
}

export type FinaleMoment = 'rotor' | 'liftoff' | 'gone' | 'parade' | 'cheer';

/** Radios por defecto (casillas). */
export const defaultReachRadius = 2;
export const defaultHoldRadius = 2.5;
export const defaultRecruitRadius = 2.5;

/** Cantidad total de tropas de una escuadra. */
export const squadSize = (squad: Pick<MissionSquad, 'troops'>): number => squad.troops.reduce((sum, troop) => sum + troop.count, 0);
