import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { getFaction } from '../src/factions';
import { BattleSim, type SimEvent } from '../src/units/battleSim';
import { canRetaliate } from '../src/units/retaliation';

const peronismo = getFaction('peronismo');
const derecha = getFaction('derecha');

const setup = () =>
  new BattleSim(createNavGrid(24, 24, []), {
    player: { col: 3.5, row: 20.5 },
    enemy: { col: 20.5, row: 3.5 },
  });

const run = (sim: BattleSim, seconds: number): SimEvent[] => {
  const events: SimEvent[] = [];
  for (let t = 0; t < seconds; t += 0.05) events.push(...sim.step(0.05));
  return events;
};

const hitsBy = (events: SimEvent[], attackerId: string, targetId: string) =>
  events.filter((e) => e.type === 'attack' && e.attackerId === attackerId && e.targetId === targetId).length;

/** Un tirador rival que le pega a "victim" desde fuera del radio de alerta y no se mueve. */
const sniper = (sim: BattleSim, pos: { col: number; row: number }) =>
  sim.addUnit({ id: 'sniper', team: 'enemy', def: { ...derecha.units.ranged, range: 4.5 }, pos, order: { kind: 'defend', anchor: pos } });

describe('auto-respuesta al recibir daño', () => {
  it('un grupo que persiguió al mismo rival no se queda empujando donde estaba: sigue a su destino', () => {
    const sim = setup();
    ['a', 'b', 'c'].forEach((id, i) => sim.addUnit({ id, team: 'player', def: peronismo.units.melee, pos: { col: 6 + i * 0.6, row: 16 } }));
    sim.addUnit({ id: 'foe', team: 'enemy', def: { ...derecha.units.melee, hp: 30 }, pos: { col: 6, row: 12 }, order: { kind: 'defend', anchor: { col: 6, row: 12 } } });
    sim.issue(['a', 'b', 'c'], 'move', { col: 6, row: 5 }, null);
    run(sim, 40);
    ['a', 'b', 'c'].forEach((id) => expect(sim.get(id)!.pos.row, id).toBeLessThan(8));
  });

  it('una tropa quieta devuelve el golpe aunque el tirador esté fuera de su radio de alerta', () => {
    const sim = setup();
    sim.addUnit({ id: 'victim', team: 'player', def: peronismo.units.melee, pos: { col: 6, row: 6 } });
    sniper(sim, { col: 6, row: 10.2 });
    sim.issue(['sniper'], 'attack', null, 'victim');
    const events = run(sim, 8);
    expect(hitsBy(events, 'victim', 'sniper')).toBeGreaterThan(0);
  });

  it('una tropa que se está moviendo frena a pelear y después sigue su camino', () => {
    const sim = setup();
    sim.addUnit({ id: 'walker', team: 'player', def: peronismo.units.melee, pos: { col: 4, row: 6 } });
    sim.addUnit({ id: 'thug', team: 'enemy', def: { ...derecha.units.melee, hp: 30 }, pos: { col: 6, row: 6 }, order: { kind: 'defend', anchor: { col: 6, row: 6 } } });
    sim.issue(['walker'], 'move', { col: 18.5, row: 6.5 });
    sim.issue(['thug'], 'attack', null, 'walker');
    const early = run(sim, 3);
    expect(hitsBy(early, 'walker', 'thug')).toBeGreaterThan(0);
    expect(sim.get('walker')!.order.kind).toBe('move');
    run(sim, 17);
    expect(sim.get('thug')).toBeUndefined();
    expect(sim.get('walker')!.pos.col).toBeGreaterThan(16);
  });

  it('avisa a los compañeros cercanos: vienen a ayudar', () => {
    const sim = setup();
    sim.addUnit({ id: 'victim', team: 'player', def: peronismo.units.melee, pos: { col: 6, row: 6 } });
    sim.addUnit({ id: 'buddy', team: 'player', def: peronismo.units.ranged, pos: { col: 3, row: 6 } });
    sniper(sim, { col: 6, row: 10.2 });
    sim.issue(['sniper'], 'attack', null, 'victim');
    const events = run(sim, 8);
    expect(hitsBy(events, 'buddy', 'sniper')).toBeGreaterThan(0);
  });

  it('defender, reparar, volver a la base y atacar a alguien puntual no salen a responder', () => {
    const anchor = { col: 1, row: 1 };
    expect(canRetaliate({ kind: 'idle', anchor })).toBe(true);
    expect(canRetaliate({ kind: 'move', target: anchor })).toBe(true);
    expect(canRetaliate({ kind: 'guard', anchor })).toBe(true);
    expect(canRetaliate({ kind: 'patrol', a: anchor, b: anchor, towardsB: true })).toBe(true);
    expect(canRetaliate({ kind: 'attack', targetId: null, target: anchor })).toBe(true);
    expect(canRetaliate({ kind: 'defend', anchor })).toBe(false);
    expect(canRetaliate({ kind: 'repair', targetId: 'x', target: anchor })).toBe(false);
    expect(canRetaliate({ kind: 'returnBase', target: anchor })).toBe(false);
    expect(canRetaliate({ kind: 'attack', targetId: 'x', target: anchor })).toBe(false);

    const sim = setup();
    sim.addUnit({ id: 'wall', team: 'player', def: peronismo.units.melee, pos: { col: 6, row: 6 } });
    sim.issue(['wall'], 'defend');
    sniper(sim, { col: 6, row: 10.2 });
    sim.issue(['sniper'], 'attack', null, 'wall');
    run(sim, 4);
    expect(sim.get('wall')!.pos.row).toBeLessThan(6.8);
  });
});
