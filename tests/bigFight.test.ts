import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { factions } from '../src/factions';
import { BattleSim } from '../src/units/battleSim';

/** Distancia a la que un jugador ve que "hay pelea al lado". */
const fightNear = 12;

type Role = 'melee' | 'ranged' | 'tank';
const roles: Role[] = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'tank'];

/**
 * Pelea grande: 24 contra 24. El jugador manda a todos contra un rival (o ataque-movimiento
 * al medio de ellos) y los rivales esperan en su lugar. Devuelve cuántos rivales quedan y la
 * peor proporción de tropas propias quietas más de 1,5 s con un rival cerca.
 */
function bigFight(order: 'target' | 'point'): { foesLeft: number; worstIdle: number } {
  const sim = new BattleSim(createNavGrid(40, 40, []), { player: { col: 3, row: 20 }, enemy: { col: 37, row: 20 } });
  const mine: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    const role = roles[i % roles.length];
    const row = 12 + (i % 8) * 2;
    const col = 8 + Math.floor(i / 8) * 1.2;
    const ecol = 26 + Math.floor(i / 8) * 1.2;
    sim.addUnit({ id: `p${i}`, team: 'player', def: factions.peronismo.units[role], pos: { col, row }, order: { kind: 'idle', anchor: { col, row } } });
    sim.addUnit({ id: `e${i}`, team: 'enemy', def: factions.liberales.units[role], pos: { col: ecol, row }, order: { kind: 'idle', anchor: { col: ecol, row } } });
    mine.push(`p${i}`);
  }
  if (order === 'target') sim.issue(mine, 'attack', null, 'e3');
  else sim.issue(mine, 'attack', { col: 28, row: 20 });
  const quiet = new Map<string, number>();
  let worstIdle = 0;
  for (let t = 0; t < 90; t += 0.05) {
    sim.step(0.05);
    const own = sim.all().filter((u) => u.team === 'player' && u.hp > 0);
    const foes = sim.all().filter((u) => u.team === 'enemy' && u.hp > 0);
    if (!own.length || !foes.length) break;
    let stuck = 0;
    own.forEach((u) => {
      const near = foes.some((f) => Math.hypot(f.pos.col - u.pos.col, f.pos.row - u.pos.row) <= fightNear);
      const seconds = near && u.activity === 'idle' ? (quiet.get(u.id) ?? 0) + 0.05 : 0;
      quiet.set(u.id, seconds);
      if (seconds > 1.5) stuck += 1;
    });
    // Con uno o dos rivales sueltos lejos ya no es una pelea grande.
    if (foes.length >= 3) worstIdle = Math.max(worstIdle, stuck / own.length);
  }
  return { foesLeft: sim.all().filter((u) => u.team === 'enemy' && u.hp > 0).length, worstIdle };
}

describe('pelea grande', () => {
  it('cuando cae el blanco mandado siguen con el rival más cercano', () => {
    const { foesLeft, worstIdle } = bigFight('target');
    expect(worstIdle).toBeLessThanOrEqual(0.25);
    // Puede quedar alguno suelto lejos de la pelea (más allá de followUpReach), no un grupo.
    expect(foesLeft).toBeLessThanOrEqual(2);
  });

  it('con ataque-movimiento nadie se queda mirando la pelea', () => {
    const { foesLeft, worstIdle } = bigFight('point');
    expect(worstIdle).toBeLessThanOrEqual(0.25);
    expect(foesLeft).toBe(0);
  });
});
