import type { ChapterDef } from '../../src/story/chapters';
import type { MissionScript } from '../../src/story/missionScript';
import { HeadlessMission, type MissionLog } from './headlessMission';
import { MissionBot } from './missionBot';

/**
 * Mide el ritmo de una misión jugada por el bot: cuánto dura, cuál es el tramo más largo sin
 * pelea y sin novedades (lo que aburre), cuánto se espera en los pasos de "aguantá", cuándo es el
 * primer choque y con cuánto margen se gana.
 */
export interface MissionPace {
  id: string;
  seed: number;
  outcome: 'won' | 'lost' | 'timeout';
  reason?: string;
  duration: number;
  /** Tramo más largo sin pelea ni novedad (s) y el paso donde pasó. */
  longestCalm: number;
  calmStep: number;
  /** Lo mismo, solo dentro de los pasos de esperar (aguantá, resistí). */
  waitCalm: number;
  firstContact: number | null;
  /** Segundos de pelea sobre la duración. */
  combatShare: number;
  /** Margen del tiempo límite al ganar, como fracción del límite (null si no hay). */
  timeMargin: number | null;
  /** Hubo pelea en los últimos 45 s (el final se siente ganado). */
  hotFinish: boolean;
  losses: number;
  fielded: number;
}

const dt = 0.05;
const maxSeconds = 900;
const finishWindow = 45;

/** `script`: el guion ya armado (dificultad, entrada, favores); sin él se juega el escrito. */
export function playMission(chapter: ChapterDef, seed: number, script?: MissionScript): MissionPace {
  const mission = new HeadlessMission(chapter, script);
  const bot = new MissionBot(mission, seed);
  const limit = Math.min(maxSeconds, (mission.script.timeLimit ?? maxSeconds) + 5);
  while (!mission.done && mission.time < limit) {
    bot.update();
    mission.advance(dt);
  }
  mission.timeout();
  return paceOf(chapter.id, seed, mission.log, mission.script.timeLimit, mission.script.steps.map((step) => step.objective.kind));
}

export function paceOf(id: string, seed: number, log: MissionLog, timeLimit: number | undefined, kinds: string[]): MissionPace {
  const result = log.result!;
  const duration = result.time;
  const active = new Set<number>(log.combat);
  log.beats.forEach((beat) => beat.kind !== 'clear' && active.add(Math.floor(beat.time)));
  const marks = [...active].sort((a, b) => a - b);
  marks.push(Math.floor(duration));
  const stepAt = (time: number): number => {
    let index = 0;
    log.stepStarts.forEach((start, i) => (time >= start ? (index = i) : undefined));
    return index;
  };
  let longestCalm = 0;
  let calmStep = 0;
  let waitCalm = 0;
  let previous = 0;
  for (const mark of marks) {
    const gap = mark - previous;
    const step = stepAt(previous + 0.5);
    if (gap > longestCalm) {
      longestCalm = gap;
      calmStep = step;
    }
    if ((kinds[step] === 'hold' || kinds[step] === 'survive' || kinds[step] === 'holdAll') && gap > waitCalm) waitCalm = gap;
    previous = mark;
  }
  const combat = [...log.combat];
  return {
    id,
    seed,
    outcome: result.outcome,
    reason: result.reason,
    duration,
    longestCalm,
    calmStep,
    waitCalm,
    firstContact: combat.length ? Math.min(...combat) : null,
    combatShare: log.combat.size / Math.max(1, duration),
    timeMargin: timeLimit && log.timeLeft !== null ? log.timeLeft / timeLimit : null,
    hotFinish: combat.some((second) => second >= duration - finishWindow),
    losses: log.losses,
    fielded: log.fielded,
  };
}
