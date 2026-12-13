import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { factions } from '../src/factions';
import { BattleSim } from '../src/units/battleSim';

type Id = keyof typeof factions;
type Role = 'melee' | 'ranged' | 'tank';
const ids = Object.keys(factions) as Id[];

/** Ejércitos espejo: mismo armado y misma plata para los dos bandos (GDD §6.12). */
const armies: Record<string, Role[]> = {
  soloMelee: ['melee', 'melee', 'melee', 'melee', 'melee', 'melee'],
  soloRanged: ['ranged', 'ranged', 'ranged', 'ranged', 'ranged'],
  soloTank: ['tank', 'tank', 'tank'],
  mixto: ['melee', 'melee', 'melee', 'ranged', 'ranged', 'tank'],
  grande: ['melee', 'melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'ranged', 'tank', 'tank'],
  infanteria: ['melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged'],
};

/** Pelea en campo abierto con ataque-movimiento; gana quien conserva más valor (vida × costo). */
function fight(a: Id, b: Id, army: Role[], seed: number): boolean {
  const sim = new BattleSim(createNavGrid(34, 34, []), { player: { col: 3, row: 17 }, enemy: { col: 31, row: 17 } });
  const cost = new Map<string, number>();
  army.forEach((role, i) => {
    const off = (((i * 7 + seed * 3) % army.length) - army.length / 2) * 0.7;
    const back = role === 'ranged' ? 1.5 : role === 'tank' ? 0.8 : 0;
    const add = (id: string, team: 'player' | 'enemy', faction: Id, col: number, row: number, goal: number): void => {
      const def = factions[faction].units[role];
      cost.set(id, def.cost);
      sim.addUnit({ id, team, def, pos: { col, row }, order: { kind: 'attack', targetId: null, target: { col: goal, row: 17 } } });
    };
    add(`p${i}`, 'player', a, 9 - back, 17 + off, 30);
    add(`e${i}`, 'enemy', b, 25 + back, 17 - off, 4);
  });
  const value = (team: string): number => sim.all().filter((u) => u.team === team && u.hp > 0).reduce((sum, u) => sum + (u.hp / u.maxHp) * (cost.get(u.id) ?? 0), 0);
  for (let t = 0; t < 150; t += 0.05) {
    sim.step(0.05);
    if (!value('player') || !value('enemy')) break;
  }
  return value('player') > value('enemy');
}

describe('balance entre facciones', () => {
  it('con la misma plata ninguna facción gana casi siempre ni casi nunca', () => {
    const rate: Record<string, number> = {};
    ids.forEach((id) => (rate[id] = 0));
    Object.values(armies).forEach((army) => {
      const wins: Record<string, number> = {};
      ids.forEach((id) => (wins[id] = 0));
      ids.forEach((a) => ids.forEach((b) => {
        if (a === b) return;
        for (let seed = 0; seed < 5; seed += 1) wins[fight(a, b, army, seed) ? a : b] += 1;
      }));
      // Cada facción juega 8 cruces × 5 peleas por armado.
      ids.forEach((id) => (rate[id] += wins[id] / 40 / Object.keys(armies).length));
    });
    ids.forEach((id) => {
      expect(rate[id], id).toBeGreaterThanOrEqual(0.3);
      expect(rate[id], id).toBeLessThanOrEqual(0.7);
    });
  });
});
