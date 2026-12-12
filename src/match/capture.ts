import type { Team } from '../core/gameState';
import { matchRules } from './rules';

export type Presence = Record<Team, number>;

/** progress va de -1 (rival) a 1 (jugador); 0 es neutral. */
export interface CaptureState {
  owner: Team | null;
  progress: number;
}

export type CaptureEvent = 'captured' | 'neutralized' | null;

const sign: Record<Team, number> = { player: 1, enemy: -1 };

/** Sólo un bando cerca: avanza hacia él (más rápido con más gente). Disputado o vacío: se queda. */
export function stepCapture(state: CaptureState, presence: Presence, dt: number): { state: CaptureState; event: CaptureEvent } {
  const present = (['player', 'enemy'] as const).filter((team) => presence[team] > 0);
  if (present.length !== 1) {
    // Sin nadie, un punto propio a medio perder se recupera solo.
    if (!present.length && state.owner && Math.abs(state.progress) < 1) {
      const target = sign[state.owner];
      const progress = clampToward(state.progress, target, dt / matchRules.captureSeconds / 2);
      return { state: { ...state, progress }, event: null };
    }
    return { state, event: null };
  }
  const team = present[0];
  const speed = Math.min(2, 1 + 0.25 * (presence[team] - 1));
  const progress = clampToward(state.progress, sign[team], (dt / matchRules.captureSeconds) * speed);
  if (Math.abs(progress) >= 1 && state.owner !== team) return { state: { owner: team, progress: sign[team] }, event: 'captured' };
  if (state.owner && state.owner !== team && Math.sign(progress) !== sign[state.owner]) return { state: { owner: null, progress }, event: 'neutralized' };
  return { state: { ...state, progress }, event: null };
}

function clampToward(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

export interface ObjectiveState {
  holder: Team | null;
  held: number;
}

export type ObjectiveEvent = 'taken' | 'lost' | 'won' | null;

/**
 * Casa Rosada (GDD §7): 30 s de control continuo. Disputada se pausa;
 * si el que la tiene se va, se corta y arranca de cero.
 */
export function stepObjective(state: ObjectiveState, presence: Presence, dt: number): { state: ObjectiveState; event: ObjectiveEvent } {
  const present = (['player', 'enemy'] as const).filter((team) => presence[team] > 0);
  if (present.length === 2) return { state, event: null };
  if (!present.length) return state.holder ? { state: { holder: null, held: 0 }, event: 'lost' } : { state, event: null };
  const team = present[0];
  if (state.holder !== team) return { state: { holder: team, held: dt }, event: 'taken' };
  const held = state.held + dt;
  return { state: { holder: team, held }, event: held >= matchRules.objectiveSeconds ? 'won' : null };
}
