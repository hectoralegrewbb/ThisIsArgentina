import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { getFaction } from '../src/factions';
import { BattleSim, distance, type SimEvent } from '../src/units/battleSim';

const peronismo = getFaction('peronismo');
const derecha = getFaction('derecha');

const setup = () => {
  const sim = new BattleSim(createNavGrid(24, 24, [{ col: 10, row: 10 }]), {
    player: { col: 3.5, row: 20.5 },
    enemy: { col: 20.5, row: 3.5 },
  });
  return sim;
};

const run = (sim: BattleSim, seconds: number): SimEvent[] => {
  const events: SimEvent[] = [];
  for (let t = 0; t < seconds; t += 0.05) events.push(...sim.step(0.05));
  return events;
};

describe('simulación de batalla', () => {
  it('mover: el grupo llega en formación y queda esperando', () => {
    const sim = setup();
    const ids = ['a', 'b', 'c'].map((id, i) => sim.addUnit({ id, team: 'player', def: peronismo.units.melee, pos: { col: 2 + i, row: 2 } }).id);
    expect(sim.issue(ids, 'move', { col: 12.5, row: 12.5 })).toBe(3);
    const events = run(sim, 12);
    expect(events.filter((e) => e.type === 'arrived')).toHaveLength(3);
    for (const id of ids) {
      const unit = sim.get(id)!;
      expect(distance(unit.pos, { col: 12.5, row: 12.5 })).toBeLessThan(1.6);
      expect(unit.order.kind).toBe('idle');
    }
  });

  it('atacar: persigue al objetivo hasta voltearlo', () => {
    const sim = setup();
    sim.addUnit({ id: 'tank', team: 'player', def: peronismo.units.tank, pos: { col: 4, row: 4 } });
    sim.addUnit({ id: 'enemy', team: 'enemy', def: derecha.units.ranged, pos: { col: 15, row: 4 }, order: { kind: 'move', target: { col: 15, row: 4 } } });
    sim.issue(['tank'], 'attack', null, 'enemy');
    const events = run(sim, 30);
    expect(events.some((e) => e.type === 'death' && e.unitId === 'enemy')).toBe(true);
    expect(sim.get('enemy')).toBeUndefined();
    expect(sim.get('tank')!.order.kind).toBe('idle');
  });

  it('defender: no persigue y recibe menos daño', () => {
    const sim = setup();
    sim.addUnit({ id: 'wall', team: 'player', def: peronismo.units.melee, pos: { col: 5, row: 5 } });
    sim.issue(['wall'], 'defend');
    sim.addUnit({ id: 'far', team: 'enemy', def: derecha.units.melee, pos: { col: 8.5, row: 5 }, order: { kind: 'defend', anchor: { col: 8.5, row: 5 } } });
    run(sim, 3);
    expect(distance(sim.get('wall')!.pos, { col: 5, row: 5 })).toBeLessThan(0.6);

    const melee = derecha.units.melee;
    sim.addUnit({ id: 'hitter', team: 'enemy', def: melee, pos: { col: 5.9, row: 5 } });
    const damage = run(sim, 1).find((e) => e.type === 'damage' && e.unitId === 'wall');
    expect(damage && damage.type === 'damage' && damage.amount).toBe(Math.round(melee.dmg * 0.7));
  });

  it('guardia: persigue dentro de su zona y vuelve a su lugar', () => {
    const sim = setup();
    sim.addUnit({ id: 'guard', team: 'player', def: peronismo.units.melee, pos: { col: 5, row: 15 } });
    sim.issue(['guard'], 'guard');
    sim.addUnit({ id: 'intruder', team: 'enemy', def: { ...derecha.units.melee, hp: 20 }, pos: { col: 8, row: 15 }, order: { kind: 'move', target: { col: 8, row: 15 } } });
    run(sim, 20);
    expect(sim.get('intruder')).toBeUndefined();
    expect(distance(sim.get('guard')!.pos, { col: 5, row: 15 })).toBeLessThan(0.8);
  });

  it('patrullar: va y vuelve entre los dos puntos', () => {
    const sim = setup();
    sim.addUnit({ id: 'p', team: 'player', def: peronismo.units.melee, pos: { col: 2.5, row: 2.5 } });
    sim.issue(['p'], 'patrol', { col: 6.5, row: 2.5 });
    const visited: number[] = [];
    for (let t = 0; t < 12; t += 0.05) {
      sim.step(0.05);
      visited.push(sim.get('p')!.pos.col);
    }
    expect(Math.max(...visited)).toBeGreaterThan(6);
    expect(visited.at(-1)).toBeDefined();
    const order = sim.get('p')!.order;
    expect(order.kind).toBe('patrol');
    expect(visited.filter((col, i) => i > 0 && col < visited[i - 1]).length).toBeGreaterThan(0);
  });

  it('volver a base: vuelve a la base de su equipo', () => {
    const sim = setup();
    sim.addUnit({ id: 'r', team: 'player', def: peronismo.units.ranged, pos: { col: 14, row: 14 } });
    sim.issue(['r'], 'returnBase');
    run(sim, 20);
    expect(distance(sim.get('r')!.pos, { col: 3.5, row: 20.5 })).toBeLessThan(1);
  });

  it('edificios: se los ataca desde el borde, la torreta tira y caen como edificio', () => {
    const sim = setup();
    const bunker = derecha.units.structure;
    sim.addStructure({ id: 'bunker', team: 'enemy', def: bunker, center: { col: 15, row: 15 }, radius: 1 });
    const tanks = [14, 15, 16].map((col, i) => sim.addUnit({ id: `tank${i}`, team: 'player', def: peronismo.units.tank, pos: { col, row: 22 } }).id);
    sim.issue(tanks, 'attack', null, 'bunker');
    const events = run(sim, 120);
    expect(events.some((e) => e.type === 'attack' && e.attackerId === 'bunker')).toBe(true);
    const death = events.find((e) => e.type === 'death' && e.unitId === 'bunker');
    expect(death).toMatchObject({ structure: true, team: 'enemy' });
    expect(sim.issue(['bunker'], 'move', { col: 2, row: 2 })).toBe(0);
  });

  it('aura: el edificio cura a los aliados cercanos', () => {
    const sim = setup();
    sim.addStructure({ id: 'ub', team: 'player', def: peronismo.units.structure, center: { col: 6, row: 6 }, radius: 0.5, heal: { perSecond: 4, radius: 3 } });
    const unit = sim.addUnit({ id: 'm', team: 'player', def: peronismo.units.melee, pos: { col: 7, row: 7 } });
    unit.hp = 50;
    const events = run(sim, 3);
    expect(unit.hp).toBeGreaterThan(55);
    expect(events.some((e) => e.type === 'heal')).toBe(true);
    expect(sim.isIdle('ub')).toBe(false);
  });

  it('en obra arranca con menos vida y se restaura sin pasarse', () => {
    const sim = setup();
    const def = peronismo.units.structure;
    const ub = sim.addStructure({ id: 'ub', team: 'player', def, center: { col: 6, row: 6 }, radius: 0.5, hp: 60 });
    expect(ub.hp).toBe(60);
    sim.restore('ub', def.hp * 3);
    expect(ub.hp).toBe(def.hp);
  });
});
