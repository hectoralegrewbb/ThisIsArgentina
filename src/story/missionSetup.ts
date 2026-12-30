import type { Difficulty } from '../match/rules';
import { sideGoalsOf } from './campaign/changas';
import { routesOf } from './campaign/routes';
import { campaignChapterOf } from './campaign';
import type { MissionAnchor, MissionEvent, MissionScript, MissionSquad } from './missionScript';
import type { MissionFavor, SideGoal } from './sideGoals';

/**
 * Lo que el jugador trae a una misión: dificultad, por dónde entra y los favores que ganó con las
 * changas de la anterior. Cada cosa es una función pura que devuelve un guion nuevo; el motor
 * juega el guion ya armado y no sabe de dónde salió cada cambio.
 */

/** Por dónde se entra a la misión (Command & Conquer dejaba elegir el territorio). */
export interface MissionRoute {
  id: string;
  title: string;
  /** Qué ganás y qué arriesgás, en una línea. */
  text: string;
  /** Dónde arranca la columna (sin esto, donde dice el guion). */
  at?: MissionAnchor;
  /** Lo que cambia en el mapa por entrar por ahí. */
  extra?: MissionEvent;
}

/** Changas ganadas por misión (id de misión → ids de changas). */
export type DoneSideGoals = Readonly<Record<string, readonly string[]>>;

export interface MissionSetup {
  level: Difficulty;
  routeId?: string | null;
  done?: DoneSideGoals;
}

interface LevelProfile {
  /** Multiplica cuántos rivales trae cada escuadra. */
  crowd: number;
  /** Multiplica vida y daño rival. */
  elite: number;
  /** Multiplica el tiempo límite y el ritmo de precios y recortes. */
  time: number;
  /** Alarmas de más o de menos antes de perder (infiltración). */
  trips: number;
  text: string;
}

/** 'normal' es el guion tal como está escrito; los otros dos lo mueven para cada lado. */
export const missionLevels: Record<Difficulty, LevelProfile> = {
  easy: { crowd: 0.65, elite: 0.8, time: 1.25, trips: 1, text: 'Menos rivales y más tiempo. Para seguir la historia.' },
  normal: { crowd: 1, elite: 1, time: 1, trips: 0, text: 'La misión como está pensada.' },
  hard: { crowd: 1.25, elite: 1.12, time: 0.92, trips: 0, text: 'Más rivales, más duros y menos tiempo. Da medalla de oro.' },
};

/** Cuántos quedan de un grupo: nunca desaparece y los grupos de uno o dos no se inflan. */
function scaledCount(count: number, crowd: number): number {
  if (crowd > 1) return count < 3 ? count : Math.ceil(count * crowd);
  return Math.max(1, Math.round(count * crowd));
}

function scaleSquad<T extends MissionSquad>(squad: T, profile: LevelProfile): T {
  return { ...squad, troops: squad.troops.map((troop) => ({ ...troop, count: scaledCount(troop.count, profile.crowd) })), elite: (squad.elite ?? 1) * profile.elite };
}

function scaleEvent<T extends MissionEvent | undefined>(event: T, profile: LevelProfile): T {
  if (!event?.squads) return event;
  return { ...event, squads: event.squads.map((squad) => (squad.team === 'enemy' ? scaleSquad(squad, profile) : squad)) };
}

export function withLevel(script: MissionScript, level: Difficulty): MissionScript {
  if (level === 'normal') return script;
  const profile = missionLevels[level];
  const { alarm, prices, cuts, timeLimit } = script;
  return {
    ...script,
    enemy: script.enemy.map((squad) => scaleSquad(squad, profile)),
    steps: script.steps.map((step) => ({
      ...step,
      onStart: scaleEvent(step.onStart, profile),
      onDone: scaleEvent(step.onDone, profile),
      waves: step.waves?.map((wave) => ({ ...wave, event: scaleEvent(wave.event, profile) })),
    })),
    sideGoals: script.sideGoals?.map((goal) => ({ ...goal, stage: scaleEvent(goal.stage, profile) })),
    timeLimit: timeLimit === undefined ? undefined : Math.round(timeLimit * profile.time),
    alarm: alarm && { ...alarm, onTrip: scaleEvent(alarm.onTrip, profile), tripsToLose: alarm.tripsToLose === undefined ? undefined : alarm.tripsToLose + profile.trips },
    prices: prices && { ...prices, every: prices.every * profile.time },
    cuts: cuts && { ...cuts, every: cuts.every === undefined ? undefined : cuts.every * profile.time },
  };
}

/** Corre toda la columna al lugar de entrada, sin desarmar cómo está formada. */
export function withRoute(script: MissionScript, route: MissionRoute | undefined): MissionScript {
  if (!route) return script;
  const { at, extra } = route;
  const first = script.player[0]?.at;
  const moved = (squad: MissionSquad): MissionSquad => {
    if (!at) return squad;
    if (!first || !('u' in first) || !('u' in squad.at) || !('u' in at)) return { ...squad, at };
    return { ...squad, at: { u: at.u + squad.at.u - first.u, v: at.v + squad.at.v - first.v } };
  };
  const mine = (extra?.squads ?? []).filter((squad) => squad.team === 'player');
  const theirs = (extra?.squads ?? []).filter((squad) => squad.team === 'enemy');
  return {
    ...script,
    player: [...script.player.map(moved), ...mine],
    enemy: [...script.enemy, ...theirs],
    structures: [...(script.structures ?? []), ...(extra?.structures ?? [])],
    hazards: [...(script.hazards ?? []), ...(extra?.hazards ?? [])],
    recruits: [...(script.recruits ?? []), ...(extra?.recruits ?? [])],
  };
}

/** Saca `drop` rivales de las escuadras comunes del arranque; cada una conserva al menos uno. */
function thinned(squads: MissionSquad[], drop: number): MissionSquad[] {
  let left = drop;
  return squads.map((squad) => {
    if (squad.tag) return squad;
    const troops = squad.troops.map((troop) => {
      const out = Math.min(left, troop.count - 1);
      left -= out;
      return { ...troop, count: troop.count - out };
    });
    return { ...squad, troops };
  });
}

export function withFavors(script: MissionScript, favors: readonly MissionFavor[]): MissionScript {
  if (!favors.length) return script;
  const start = script.player[0].at;
  const seconds = favors.reduce((sum, favor) => sum + (favor.seconds ?? 0), 0);
  return {
    ...script,
    player: [...script.player, ...favors.flatMap((favor) => (favor.squads ?? []).map((squad) => ({ ...squad, at: start })))],
    enemy: thinned(script.enemy, favors.reduce((sum, favor) => sum + (favor.thin ?? 0), 0)),
    hazards: [...(script.hazards ?? []), ...favors.flatMap((favor) => favor.hazards ?? [])],
    timeLimit: script.timeLimit === undefined ? undefined : script.timeLimit + seconds,
  };
}

/** Favores que llegan a una misión: los de las changas hechas en la anterior del mismo capítulo. */
export function favorsFor(missionId: string, done: DoneSideGoals = {}): MissionFavor[] {
  const missions = campaignChapterOf(missionId)?.missions ?? [];
  const previous = missions[missions.findIndex((mission) => mission.id === missionId) - 1];
  if (!previous) return [];
  const ids = done[previous.id] ?? [];
  return sideGoalsOf(previous.id).flatMap((goal) => (goal.favor && ids.includes(goal.id) ? [goal.favor] : []));
}

/** El guion que se juega: el escrito, más changas, ruta, favores y dificultad. */
export function buildMissionScript(missionId: string, script: MissionScript, setup: MissionSetup): MissionScript {
  const sideGoals: SideGoal[] = sideGoalsOf(missionId);
  const route = routesOf(missionId).find((candidate) => candidate.id === setup.routeId);
  const staged = withRoute({ ...script, sideGoals: [...(script.sideGoals ?? []), ...sideGoals] }, route);
  return withLevel(withFavors(staged, favorsFor(missionId, setup.done)), setup.level);
}
