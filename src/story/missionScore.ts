import type { MatchStats } from '../core/gameState';
import type { MissionScript } from './missionScript';

/**
 * Resultado de una misión del modo historia: estrellas y puntaje. Puro, así lo usan la
 * pantalla final (que lo cuenta animado) y el guardado del mejor resultado.
 */
export interface MissionResult {
  stars: number;
  score: number;
  /** Ganó antes del tiempo de referencia. */
  fast: boolean;
  /** Cuidó a la columna: perdió menos de los que se sumaron (o casi nadie). */
  careful: boolean;
  par: number;
}

/** Tiempo de referencia: un poco más de la mitad del límite, o 8 minutos si no tiene. */
export function missionPar(script: Pick<MissionScript, 'timeLimit'>): number {
  return script.timeLimit ? Math.round(script.timeLimit * 0.6) : 480;
}

export function missionResult(stats: MatchStats, elapsed: number, par: number, won: boolean): MissionResult {
  const fast = won && elapsed <= par;
  const careful = won && stats.losses <= Math.max(3, stats.produced);
  if (!won) return { stars: 0, score: 0, fast, careful, par };
  const raw = 1000 + stats.kills * 15 + stats.produced * 40 + stats.specials * 75 - stats.losses * 30 + Math.max(0, par - elapsed) * 3;
  return { stars: 1 + Number(fast) + Number(careful), score: Math.max(100, Math.round(raw / 10) * 10), fast, careful, par };
}
