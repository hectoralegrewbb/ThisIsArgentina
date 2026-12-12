import type { GameState } from '../core/gameState';
import type { DailyRecord } from '../core/preferences';
import { factions, type FactionId } from '../factions';
import { allMaps } from '../maps';
import type { Difficulty } from './rules';

/**
 * Desafío del día: la misma partida para todos ese día (facción, rival, mapa y una condición extra),
 * armada a partir de la fecha. Cumplirlo días seguidos arma una racha.
 */
export type DailyGoalId = 'fast' | 'careful' | 'flags' | 'builder' | 'demolish';

export interface DailyGoal {
  id: DailyGoalId;
  /** Cómo se lee en la tarjeta: "Ganá en menos de 10 minutos". */
  text: string;
  met: (state: GameState) => boolean;
}

export const dailyGoals: Record<DailyGoalId, DailyGoal> = {
  fast: { id: 'fast', text: 'Ganá en menos de 10 minutos', met: (s) => s.match.elapsed <= 600 },
  careful: { id: 'careful', text: 'Ganá perdiendo 6 tropas o menos', met: (s) => s.match.stats.losses <= 6 },
  flags: { id: 'flags', text: 'Ganá habiendo tomado 4 banderas', met: (s) => s.match.stats.captured >= 4 },
  builder: { id: 'builder', text: 'Ganá levantando 2 edificios', met: (s) => s.match.stats.built >= 2 },
  demolish: { id: 'demolish', text: 'Ganá derribando un edificio rival', met: (s) => s.match.stats.destroyed >= 1 },
};

export interface DailyChallenge {
  /** Día del desafío, "AAAA-MM-DD" en hora local. */
  key: string;
  factionId: FactionId;
  enemyFactionId: FactionId;
  enemyLeaderId: string;
  mapId: string;
  difficulty: Difficulty;
  goal: DailyGoal;
}

/** Lunes tranqui, semana normal, finde picante. */
const difficultyByWeekday: Difficulty[] = ['hard', 'easy', 'normal', 'normal', 'normal', 'normal', 'hard'];

const pad = (n: number): string => String(n).padStart(2, '0');

export const dayKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** El día anterior a una clave (cruza meses y años). */
export function previousDayKey(key: string): string {
  const date = parseKey(key);
  date.setDate(date.getDate() - 1);
  return dayKey(date);
}

/** Generador chico y determinista: la misma fecha da siempre el mismo desafío. */
function seededRandom(key: string): () => number {
  let seed = [...key].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailyChallenge(key: string): DailyChallenge {
  const random = seededRandom(key);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length];
  const ids = Object.keys(factions) as FactionId[];
  const factionId = pick(ids);
  const enemyFactionId = pick(ids.filter((id) => id !== factionId));
  const enemyLeaderId = pick(factions[enemyFactionId].leaders).id;
  const mapId = pick(allMaps.filter((map) => !map.bonus)).id;
  const goal = dailyGoals[pick(Object.keys(dailyGoals) as DailyGoalId[])];
  return { key, factionId, enemyFactionId, enemyLeaderId, mapId, difficulty: difficultyByWeekday[parseKey(key).getDay()], goal };
}

/** ¿La partida terminada cumplió el desafío? (hay que ganar y además la condición). */
export const dailyMet = (challenge: DailyChallenge, state: GameState): boolean => state.match.phase === 'won' && challenge.goal.met(state);

/** Anota un desafío cumplido: suma racha si el anterior fue ayer, no cuenta dos veces el mismo día. */
export function recordDaily(record: DailyRecord, key: string): DailyRecord {
  if (record.last === key) return record;
  const streak = record.last === previousDayKey(key) ? record.streak + 1 : 1;
  return { last: key, streak, best: Math.max(record.best, streak) };
}

/** Racha que se ve hoy: si el último cumplido fue antes de ayer, ya se cortó. */
export function liveStreak(record: DailyRecord, today: string): number {
  return record.last === today || record.last === previousDayKey(today) ? record.streak : 0;
}
