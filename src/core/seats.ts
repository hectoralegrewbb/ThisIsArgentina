import { factions, type FactionId } from '../factions';
import { getMode, type MatchMode, type Team } from './teams';

/** Facción y líder de un asiento extra (los bots de 'third' y 'fourth'). */
export interface SeatPick {
  factionId: FactionId;
  leaderId: string;
}

export type ExtraSeats = Partial<Record<Exclude<Team, 'player' | 'enemy'>, SeatPick>>;

const pickOne = <T>(items: readonly T[], random: () => number): T => items[Math.floor(random() * items.length) % items.length];

/** Líder al azar de una facción. */
export function randomLeader(factionId: FactionId, random: () => number): string {
  return pickOne(factions[factionId].leaders, random).id;
}

/**
 * Reparte facciones a los asientos extra del modo: primero las que todavía no están en la mesa,
 * así en 2 vs 2 o todos contra todos no se repite un color mientras alcancen las cinco.
 */
export function pickExtraSeats(mode: MatchMode, taken: FactionId[], random: () => number = Math.random): ExtraSeats {
  const seats: ExtraSeats = {};
  const used = [...taken];
  getMode(mode).seats.forEach((team) => {
    if (team !== 'third' && team !== 'fourth') return;
    const all = Object.keys(factions) as FactionId[];
    const fresh = all.filter((id) => !used.includes(id));
    const factionId = pickOne(fresh.length ? fresh : all, random);
    used.push(factionId);
    seats[team] = { factionId, leaderId: randomLeader(factionId, random) };
  });
  return seats;
}

/** Facción de cada asiento de la partida. */
export function seatFaction(state: { factionId: FactionId; enemyFactionId: FactionId; seats: ExtraSeats }, team: Team): FactionId {
  if (team === 'player') return state.factionId;
  if (team === 'enemy') return state.enemyFactionId;
  return state.seats[team]?.factionId ?? state.enemyFactionId;
}
