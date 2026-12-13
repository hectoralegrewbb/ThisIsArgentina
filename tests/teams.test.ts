import { describe, expect, it } from 'vitest';
import { findPath, nearestWalkable } from '../src/core/pathfinding';
import { pickExtraSeats } from '../src/core/seats';
import { Alliances, modes } from '../src/core/teams';
import { factions } from '../src/factions';
import { baseMaps, getMatchMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { EnemyAi, type AiWorld } from '../src/match/enemyAi';
import { Rivalry, grudgeSeconds } from '../src/match/rivalry';
import { difficulties } from '../src/match/rules';

const homes = {
  player: { col: 6, row: 30 },
  enemy: { col: 30, row: 6 },
  third: { col: 6, row: 6 },
  fourth: { col: 30, row: 30 },
};
const everyone = () => true;

describe('bandos', () => {
  it('en 2 vs 2 tu aliado es amigo y los otros dos, rivales', () => {
    const alliances = new Alliances(modes.twoVsTwo);
    expect(alliances.friendly('player', 'third')).toBe(true);
    expect(alliances.foesOf('player')).toEqual(['enemy', 'fourth']);
    expect(alliances.alliesOf('third')).toEqual(['player']);
  });

  it('en todos contra todos nadie es amigo de nadie', () => {
    const alliances = new Alliances(modes.freeForAll);
    expect(alliances.foesOf('third')).toEqual(['player', 'enemy', 'fourth']);
    expect(alliances.alliesOf('enemy')).toEqual([]);
  });

  it('los bots extra no repiten facción mientras alcancen las cinco', () => {
    const seats = pickExtraSeats('freeForAll', ['peronismo', 'zurdos'], () => 0.99);
    const picked = [seats.third?.factionId, seats.fourth?.factionId];
    expect(new Set(['peronismo', 'zurdos', ...picked]).size).toBe(4);
    picked.forEach((id, i) => expect(factions[id!].leaders.map((leader) => leader.id)).toContain([seats.third, seats.fourth][i]?.leaderId));
    expect(pickExtraSeats('duel', ['peronismo', 'zurdos'])).toEqual({});
  });
});

describe('a quién le apunta cada bot', () => {
  it('en todos contra todos va por la base más cercana, no siempre por vos', () => {
    const rivalry = new Rivalry(new Alliances(modes.freeForAll), homes);
    expect(rivalry.targetOf('enemy', everyone, 0)).not.toBe('player');
    expect(rivalry.targetOf('third', everyone, 0)).toBe('player');
  });

  it('se la agarra con quien le pegó y lo sigue hasta que cae', () => {
    const rivalry = new Rivalry(new Alliances(modes.freeForAll), homes);
    const first = rivalry.targetOf('enemy', everyone, 0);
    const other = first === 'third' ? 'fourth' : 'third';
    rivalry.hit('enemy', other, 10);
    expect(rivalry.targetOf('enemy', everyone, 12)).toBe(other);
    expect(rivalry.targetOf('enemy', everyone, 12 + grudgeSeconds)).toBe(other);
  });

  it('no se pelea con su aliado ni apunta a un bando que ya cayó', () => {
    const rivalry = new Rivalry(new Alliances(modes.twoVsTwo), homes);
    rivalry.hit('third', 'player', 1);
    expect(rivalry.targetOf('third', everyone, 2)).not.toBe('player');
    const target = rivalry.targetOf('enemy', everyone, 0);
    const left = rivalry.targetOf('enemy', (team) => team !== target, 0);
    expect(left).not.toBe(target);
    expect(['player', 'third']).toContain(left);
  });
});

describe('IA que cuida a su aliado', () => {
  const world = (overrides: Partial<AiWorld> = {}): AiWorld => ({
    time: 10,
    influence: 0,
    population: 6,
    populationCap: 20,
    queueLength: 2,
    costs: { melee: 50, ranged: 60, tank: 150 },
    structureCost: 100,
    canBuild: false,
    structures: 0,
    units: Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, role: 'melee' as const, pos: { col: 6 + i * 0.2, row: 7 }, idle: true })),
    foes: [],
    points: [],
    home: homes.third,
    foeHome: homes.enemy,
    allyHomes: [homes.player],
    objective: { col: 18, row: 18 },
    objectiveHolder: null,
    abilities: [],
    engaged: 0,
    upgradesOwned: 0,
    upgrades: [],
    ...overrides,
  });

  it('manda parte de su gente cuando atacan la base de su aliado', () => {
    const ai = new EnemyAi(difficulties.normal);
    const commands = ai.update(1, () => world({ foes: [{ col: 6, row: 29 }, { col: 7, row: 29 }, { col: 6, row: 28 }] }));
    const defend = commands.find((command) => command.type === 'order' && command.reason === 'defend');
    expect(defend).toBeTruthy();
    if (defend?.type !== 'order') return;
    expect(defend.ids.length).toBeGreaterThanOrEqual(2);
    expect(defend.ids.length).toBeLessThan(6);
    expect(defend.point.row).toBeGreaterThan(25);
  });

  it('un solo intruso cerca del aliado no lo saca de lo suyo', () => {
    const ai = new EnemyAi(difficulties.normal);
    const commands = ai.update(1, () => world({ foes: [{ col: 6, row: 29 }] }));
    expect(commands.some((command) => command.type === 'order' && command.reason === 'defend')).toBe(false);
  });
});

describe('mapas para varios bandos', () => {
  it.each(baseMaps.map((map) => map.id))('%s: cuatro bases separadas, conectadas y más banderas', (id) => {
    const duel = getMatchMap(id, 'duel');
    const big = getMatchMap(id, 'freeForAll');
    expect(big.cols).toBeGreaterThan(duel.cols);
    expect(big.strategicPoints.length).toBeGreaterThan(duel.strategicPoints.length);
    const seats = modes.freeForAll.seats;
    const layout = buildLayout(big, true, seats);
    seats.forEach((a) =>
      seats.forEach((b) => {
        if (a === b) return;
        const from = nearestWalkable(layout.nav, layout.rally[a]);
        const to = nearestWalkable(layout.nav, layout.rally[b]);
        expect(findPath(layout.nav, from, to).length, `${a} → ${b}`).toBeGreaterThan(0);
      }),
    );
    const cells = new Set(seats.flatMap((team) => {
      const f = layout.bases[team];
      return Array.from({ length: f.w * f.d }, (_, i) => `${f.col + (i % f.w)},${f.row + Math.floor(i / f.w)}`);
    }));
    expect(cells.size).toBe(seats.reduce((sum, team) => sum + layout.bases[team].w * layout.bases[team].d, 0));
  });
});
