import { factions, type FactionId } from '../../src/factions';
import { playMatch, type MatchOptions, type MatchResult } from './headlessMatch';

/**
 * Todos contra todos con partidas completas: cada cruce se juega desde los dos lados del mapa,
 * con cada líder de las dos facciones rotando y en varios mapas. Un empate por tiempo vale medio.
 */
export interface FactionScore {
  id: FactionId;
  games: number;
  wins: number;
  rate: number;
  /** Por rival: partidas ganadas sobre jugadas. */
  versus: Partial<Record<FactionId, number>>;
}

export interface LeaderScore {
  faction: FactionId;
  leader: string;
  games: number;
  rate: number;
}

export interface RoundRobinReport {
  factions: FactionScore[];
  leaders: LeaderScore[];
  timeouts: number;
  avgDuration: number;
  byObjective: number;
  /** Nivel promedio al terminar y cuántas habilidades y mejoras usó cada bando por partida. */
  avgLevel: number;
  avgCasts: number;
  avgUpgrades: number;
}

const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

export function roundRobin(maps: string[], seeds: number[], options: MatchOptions = {}): RoundRobinReport {
  const ids = Object.keys(factions) as FactionId[];
  const wins = new Map<string, number>();
  const games = new Map<string, number>();
  const add = (key: string, won: number): void => {
    wins.set(key, (wins.get(key) ?? 0) + won);
    games.set(key, (games.get(key) ?? 0) + 1);
  };
  const results: MatchResult[] = [];
  ids.forEach((a, ai) => ids.forEach((b, bi) => {
    if (ai === bi) return;
    maps.forEach((mapId) => seeds.forEach((seed) => {
      // El líder rota con la semilla: cada facción pasa por sus tres líderes.
      const la = factions[a].leaders[(seed + ai) % 3].id;
      const lb = factions[b].leaders[(seed + bi + 1) % 3].id;
      const result = playMatch({ faction: factions[a], leaderId: la }, { faction: factions[b], leaderId: lb }, seed * 101 + ai * 7 + bi, mapId, options);
      results.push(result);
      const aWon = result.winner === 'player' ? 1 : result.winner === 'enemy' ? 0 : 0.5;
      add(a, aWon);
      add(b, 1 - aWon);
      add(`${a}>${b}`, aWon);
      add(`${b}>${a}`, 1 - aWon);
      add(`${a}:${la}`, aWon);
      add(`${b}:${lb}`, 1 - aWon);
    }));
  }));
  const rate = (key: string): number => (wins.get(key) ?? 0) / Math.max(1, games.get(key) ?? 0);
  return {
    factions: ids.map((id) => ({
      id,
      games: games.get(id) ?? 0,
      wins: wins.get(id) ?? 0,
      rate: rate(id),
      versus: Object.fromEntries(ids.filter((other) => other !== id).map((other) => [other, rate(`${id}>${other}`)])),
    })),
    leaders: ids.flatMap((faction) => factions[faction].leaders.map((leader) => ({ faction, leader: leader.id, games: games.get(`${faction}:${leader.id}`) ?? 0, rate: rate(`${faction}:${leader.id}`) }))),
    timeouts: results.filter((r) => r.winner === null).length,
    avgDuration: results.reduce((sum, r) => sum + r.duration, 0) / Math.max(1, results.length),
    byObjective: results.filter((r) => r.reason === 'objective').length,
    avgLevel: mean(results.map((r) => (r.levels.player + r.levels.enemy) / 2)),
    avgCasts: mean(results.map((r) => (r.casts.player + r.casts.enemy) / 2)),
    avgUpgrades: mean(results.map((r) => (r.upgrades.player + r.upgrades.enemy) / 2)),
  };
}
