import { describe, expect, it } from 'vitest';
import { canCarry, fairSpots, RelicField, relicDefs, relicKinds, relicRules, type RelicUnit, type RelicWorld } from '../src/match/relics';

const homes = { player: { col: 5, row: 24 }, enemy: { col: 24, row: 5 }, third: { col: 5, row: 5 }, fourth: { col: 24, row: 24 } };
const world = (units: RelicUnit[]): RelicWorld => ({ units: () => units, home: (team) => homes[team] });
const foot = (id: string, team: 'player' | 'enemy', col: number, row: number): RelicUnit => ({ id, team, role: 'melee', pos: { col, row } });

describe('recolectables', () => {
  it('cada uno da Influencia y algo más que se explica en el aviso', () => {
    expect(relicKinds).toEqual(['choripan', 'maletin', 'jubilados', 'ensobrados']);
    for (const kind of relicKinds) {
      expect(relicDefs[kind].influence).toBeGreaterThan(0);
      expect(relicDefs[kind].reward).toContain(`+${relicDefs[kind].influence}`);
    }
  });

  it('solo la gente a pie los carga', () => {
    expect(canCarry('melee')).toBe(true);
    expect(canCarry('ranged')).toBe(true);
    expect(canCarry('tank')).toBe(false);
    expect(canCarry('structure')).toBe(false);
  });

  it('aparecen en lugares justos: a la misma distancia de las dos bases y lejos de ambas', () => {
    const spots = fairSpots(29, 29, () => true, [homes.player, homes.enemy]);
    expect(spots.length).toBeGreaterThan(10);
    for (const spot of spots) {
      const a = Math.hypot(spot.col - homes.player.col, spot.row - homes.player.row);
      const b = Math.hypot(spot.col - homes.enemy.col, spot.row - homes.enemy.row);
      expect(Math.abs(a - b)).toBeLessThanOrEqual(relicRules.fairSlack);
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(relicRules.minFromBase);
    }
  });

  it('el primero aparece a su hora y nunca hay más de dos', () => {
    const field = new RelicField(fairSpots(29, 29, () => true, [homes.player, homes.enemy]), () => 0.3);
    const empty = world([]);
    expect(field.step(relicRules.firstAt - 1, empty)).toEqual([]);
    expect(field.step(1, empty).map((e) => e.type)).toEqual(['spawned']);
    field.step(relicRules.every, empty);
    field.step(relicRules.every, empty);
    expect(field.relics).toHaveLength(relicRules.maxOnMap);
    expect(field.relics[0].kind).not.toBe(field.relics[1].kind);
  });

  it('una tropa a pie lo levanta, lo lleva y al llegar a su base se entrega', () => {
    const field = new RelicField([]);
    const relic = field.spawn('maletin', { col: 14.5, row: 14.5 });
    const runner = foot('a', 'player', 14.6, 14.4);
    const tank: RelicUnit = { id: 't', team: 'enemy', role: 'tank', pos: { col: 14.5, row: 14.5 } };
    const picked = field.step(0.1, world([tank, runner]));
    expect(picked).toEqual([{ type: 'picked', relic, team: 'player', carrierId: 'a' }]);
    runner.pos = { col: 10, row: 18 };
    expect(field.step(0.1, world([runner]))).toEqual([]);
    expect(relic.pos).toEqual({ col: 10, row: 18 });
    runner.pos = { col: 6, row: 22 };
    expect(field.step(0.1, world([runner]))).toEqual([{ type: 'delivered', relic, team: 'player' }]);
    expect(field.relics).toHaveLength(0);
  });

  it('si voltean al que lo lleva, queda tirado y lo levanta otro', () => {
    const field = new RelicField([]);
    const relic = field.spawn('choripan', { col: 14.5, row: 14.5 });
    field.step(0.1, world([foot('a', 'player', 14.5, 14.5)]));
    expect(field.step(0.1, world([])).map((e) => e.type)).toEqual(['dropped']);
    expect(relic.carrierId).toBeNull();
    const taken = field.step(0.1, world([foot('b', 'enemy', 14.2, 14.8)]));
    expect(taken).toEqual([{ type: 'picked', relic, team: 'enemy', carrierId: 'b' }]);
  });

  it('uno por cabeza: quien ya lleva uno no levanta otro', () => {
    const field = new RelicField([]);
    field.spawn('choripan', { col: 14.5, row: 14.5 });
    const second = field.spawn('maletin', { col: 14.8, row: 14.5 });
    field.step(0.1, world([foot('a', 'player', 14.6, 14.5)]));
    field.step(0.1, world([foot('a', 'player', 14.6, 14.5)]));
    expect(second.carrierId).toBeNull();
  });
});
