import { describe, expect, it } from 'vitest';
import { createNavGrid } from '../src/core/pathfinding';
import { nextGoal } from '../src/core/goals';
import { createInitialState } from '../src/core/gameState';
import { getFaction } from '../src/factions';
import { footprintAt, pickSpot, placementProblem, validCells, type PlacementWorld } from '../src/match/placement';
import { BattleSim, selfRepairDelay, type SimEvent } from '../src/units/battleSim';

const peronismo = getFaction('peronismo');

const run = (sim: BattleSim, seconds: number): SimEvent[] => {
  const events: SimEvent[] = [];
  for (let t = 0; t < seconds; t += 0.05) events.push(...sim.step(0.05));
  return events;
};

const withStructure = (hp: number) => {
  const nav = createNavGrid(24, 24, [{ col: 10, row: 10 }]);
  const sim = new BattleSim(nav, { player: { col: 3.5, row: 20.5 }, enemy: { col: 20.5, row: 3.5 } });
  sim.addStructure({ id: 'ub', team: 'player', def: peronismo.units.structure, center: { col: 10.5, row: 10.5 }, radius: 0.55, hp });
  return sim;
};

describe('reparación', () => {
  it('una unidad camina hasta el edificio y lo deja como nuevo', () => {
    const sim = withStructure(100);
    sim.addUnit({ id: 'm', team: 'player', def: peronismo.units.melee, pos: { col: 6, row: 10 } });
    expect(sim.canRepair('ub', 'player')).toBe(true);
    expect(sim.issue(['m'], 'repair', null, 'ub')).toBe(1);
    const events = run(sim, 40);
    const ub = sim.get('ub')!;
    expect(ub.hp).toBe(ub.maxHp);
    expect(events.some((e) => e.type === 'repair' && e.done)).toBe(true);
    expect(sim.get('m')!.order.kind).toBe('idle');
  });

  it('los vehículos no reparan y no se repara al rival ni lo sano', () => {
    const sim = withStructure(100);
    sim.addUnit({ id: 't', team: 'player', def: peronismo.units.tank, pos: { col: 6, row: 10 } });
    expect(sim.issue(['t'], 'repair', null, 'ub')).toBe(0);
    expect(sim.canRepair('ub', 'enemy')).toBe(false);
    const full = withStructure(peronismo.units.structure.hp);
    expect(full.canRepair('ub', 'player')).toBe(false);
  });

  it('un edificio sin recibir daño se repara solo, despacio', () => {
    const sim = withStructure(100);
    run(sim, selfRepairDelay - 1);
    expect(sim.get('ub')!.hp).toBe(100);
    run(sim, 6);
    expect(sim.get('ub')!.hp).toBeGreaterThan(100);
    expect(sim.isSelfRepairing('ub')).toBe(true);
  });
});

describe('colocación de edificios', () => {
  const world = (overrides: Partial<PlacementWorld> = {}): PlacementWorld => ({
    nav: createNavGrid(24, 24, [{ col: 2, row: 20 }]),
    team: 'player',
    base: { col: 3, row: 21 },
    structures: [],
    left: 3,
    keepClear: [{ col: 6.5, row: 18.5 }],
    ...overrides,
  });

  it('acepta cerca de la base y explica por qué no en otros lugares', () => {
    expect(placementProblem(world(), footprintAt({ col: 5.2, row: 21.7 }))).toBeNull();
    expect(placementProblem(world(), footprintAt({ col: 2.4, row: 20.4 }))).toBe('blocked');
    expect(placementProblem(world(), footprintAt({ col: 18, row: 4 }))).toBe('far');
    expect(placementProblem(world(), footprintAt({ col: 6.2, row: 18.3 }))).toBe('crowded');
    expect(placementProblem(world({ left: 0 }), footprintAt({ col: 5, row: 21 }))).toBe('limit');
  });

  it('un edificio propio estira la zona construible', () => {
    const far = footprintAt({ col: 11, row: 21 });
    expect(placementProblem(world(), far)).toBe('far');
    expect(placementProblem(world({ structures: [{ col: 9.5, row: 21.5 }] }), far)).toBeNull();
  });

  it('la IA usa su lote preferido o el lugar válido más cercano', () => {
    const preferred = [{ col: 4, row: 19, w: 1, d: 1 }];
    expect(pickSpot(world(), preferred, { col: 5, row: 17 })).toEqual(preferred[0]);
    const taken = world({ nav: createNavGrid(24, 24, [{ col: 2, row: 20 }, { col: 4, row: 19 }]) });
    const spot = pickSpot(taken, preferred, { col: 5, row: 17 });
    expect(spot).not.toBeNull();
    expect(placementProblem(taken, spot!)).toBeNull();
    expect(validCells(world()).length).toBeGreaterThan(10);
  });
});

describe('objetivo guía', () => {
  it('arranca pidiendo tropas y no retrocede a uno ya cumplido', () => {
    const state = createInitialState('peronismo', { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 } as never);
    expect(nextGoal(state).id).toBe('produce');
    const produced = { ...state, match: { ...state.match, stats: { ...state.match.stats, produced: 2 } } };
    const goal = nextGoal(produced);
    expect(goal.id).toBe('points');
    expect(nextGoal(state, goal.index).id).toBe('points');
  });
});
