import type { Team } from '../core/gameState';
import { allTeams, Alliances } from '../core/teams';
import { matchRules } from './rules';

/** Cuántos de cada asiento hay cerca (el que falta cuenta como cero). */
export type Presence = Partial<Record<Team, number>>;

/**
 * Bandera de un punto estratégico. Con dueño, `progress` es cuánto la sostiene (1 = firme);
 * sin dueño, es cuánto la tiene ganada `claimant`, el que la está tomando.
 */
export interface CaptureState {
  owner: Team | null;
  progress: number;
  claimant?: Team | null;
}

export type CaptureEvent = 'captured' | 'neutralized' | null;

const duel = new Alliances();

const count = (presence: Presence, team: Team): number => presence[team] ?? 0;

/** Los asientos que están cerca, el más numeroso primero. */
function presentTeams(presence: Presence): Team[] {
  return allTeams.filter((team) => count(presence, team) > 0).sort((a, b) => count(presence, b) - count(presence, a));
}

/** Si todos los presentes son del mismo bando, el que más gente tiene; si no, nadie. */
function soleSide(presence: Presence, alliances: Alliances): Team | null {
  const present = presentTeams(presence);
  if (!present.length) return null;
  return present.every((team) => alliances.friendly(team, present[0])) ? present[0] : null;
}

const toward = (value: number, target: number, step: number): number => (value < target ? Math.min(target, value + step) : Math.max(target, value - step));

/** Sólo un bando cerca: avanza hacia él (más rápido con más gente). Disputado o vacío: se queda. */
export function stepCapture(state: CaptureState, presence: Presence, dt: number, alliances: Alliances = duel): { state: CaptureState; event: CaptureEvent } {
  const present = presentTeams(presence);
  const team = soleSide(presence, alliances);
  if (!team) {
    // Sin nadie, un punto propio a medio perder se recupera solo.
    if (!present.length && state.owner && state.progress < 1) {
      return { state: { ...state, progress: toward(state.progress, 1, dt / matchRules.captureSeconds / 2) }, event: null };
    }
    return { state, event: null };
  }
  const crowd = present.filter((other) => alliances.friendly(other, team)).reduce((sum, other) => sum + count(presence, other), 0);
  const step = (dt / matchRules.captureSeconds) * Math.min(2, 1 + 0.25 * (crowd - 1));

  if (state.owner && alliances.friendly(state.owner, team)) {
    return { state: { ...state, progress: toward(state.progress, 1, step) }, event: null };
  }
  if (state.owner) {
    const progress = toward(state.progress, 0, step);
    if (progress > 0) return { state: { ...state, progress }, event: null };
    return { state: { owner: null, claimant: team, progress: 0 }, event: 'neutralized' };
  }
  // Sin dueño: si el que venía tomándola es de otro bando, primero hay que bajarle lo ganado.
  const claimant = state.claimant ?? null;
  if (claimant && alliances.hostile(claimant, team) && state.progress > 0) {
    const progress = toward(state.progress, 0, step);
    return { state: { owner: null, claimant: progress > 0 ? claimant : team, progress }, event: null };
  }
  const progress = toward(state.progress, 1, step);
  if (progress >= 1) return { state: { owner: team, claimant: null, progress: 1 }, event: 'captured' };
  return { state: { owner: null, claimant: team, progress }, event: null };
}

/** Escalones de una bandera que se llena: cada uno se siente en la mano. */
const captureNotches = 4;

/** ¿Este paso le sumó un escalón a `team` en una bandera sin dueño? (el último es la captura misma). */
export function gainedNotch(before: CaptureState, after: CaptureState, team: Team): boolean {
  if (after.owner || after.claimant !== team || after.progress >= 1) return false;
  const from = before.claimant === team && !before.owner ? before.progress : 0;
  return Math.floor(after.progress * captureNotches) > Math.floor(from * captureNotches);
}

export interface ObjectiveState {
  holder: Team | null;
  held: number;
}

export type ObjectiveEvent = 'taken' | 'lost' | 'won' | null;

/**
 * Casa Rosada (GDD §7): 30 s de control continuo de un mismo bando. Disputada se pausa;
 * si el bando que la tiene se va, se corta y arranca de cero.
 */
export function stepObjective(state: ObjectiveState, presence: Presence, dt: number, alliances: Alliances = duel): { state: ObjectiveState; event: ObjectiveEvent } {
  const present = presentTeams(presence);
  if (!present.length) return state.holder ? { state: { holder: null, held: 0 }, event: 'lost' } : { state, event: null };
  const team = soleSide(presence, alliances);
  if (!team) return { state, event: null };
  if (!state.holder || alliances.hostile(state.holder, team)) return { state: { holder: team, held: dt }, event: 'taken' };
  // Un aliado que releva al que la tenía sigue sumando el mismo reloj.
  const holder = present.includes(state.holder) ? state.holder : team;
  const held = state.held + dt;
  return { state: { holder, held }, event: held >= matchRules.objectiveSeconds ? 'won' : null };
}
