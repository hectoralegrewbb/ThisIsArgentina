import { describe, expect, it } from 'vitest';
import { CutLedger, OfficeClaims, cutEffects } from '../src/story/cutLedger';
import { MissionRunner, type MissionWorld } from '../src/story/missionRunner';
import type { MissionAnchor, MissionScript } from '../src/story/missionScript';
import { cutStatus } from '../src/ui/hud/cutBoard';

describe('CutLedger', () => {
  it('corta en orden con el reloj y para cuando ya cortó todo', () => {
    const ledger = new CutLedger({ every: 10, order: ['damage', 'speed', 'armor'] });
    expect(ledger.step(9)).toEqual([]);
    expect(ledger.step(1)).toEqual([{ type: 'cut', kind: 'damage' }]);
    expect(ledger.snapshot()).toEqual({ cuts: ['damage'], next: 10 });
    ledger.step(10);
    ledger.step(10);
    expect(ledger.snapshot()).toEqual({ cuts: ['damage', 'speed', 'armor'], next: null });
    expect(ledger.step(100)).toEqual([]);
  });

  it('recupera lo último y, sin nada cortado, demora el próximo', () => {
    const ledger = new CutLedger({ every: 10 });
    ledger.cut('armor');
    ledger.cut('speed');
    ledger.step(8);
    expect(ledger.restore()).toEqual({ type: 'restore', kind: 'speed' });
    expect(ledger.snapshot()).toEqual({ cuts: ['armor'], next: 10 });
    ledger.restore();
    expect(ledger.restore()).toEqual({ type: 'restore', kind: null });
  });

  it('los recortes se suman', () => {
    const ledger = new CutLedger();
    ledger.cut('speed');
    ledger.cut('damage');
    ledger.cut('damage');
    expect(ledger.bonus()).toEqual({ dmg: cutEffects.damage.dmg, taken: 1, speed: cutEffects.speed.speed });
    expect(ledger.step(999)).toEqual([]);
  });

  it('el cartel dice cuánto falta', () => {
    expect(cutStatus({ cuts: [], next: 12 })).toBe('Próximo recorte en 12 s');
    expect(cutStatus({ cuts: ['speed'], next: null })).toBe('Recuperá ministerios');
    expect(cutStatus({ cuts: [], next: null })).toBe('Sin recortes');
  });
});

describe('OfficeClaims', () => {
  it('se toma quedándose; soltarlo baja despacio; se toma una sola vez', () => {
    const offices = new OfficeClaims(2, 4);
    expect(offices.step(3, [true, false])).toEqual([]);
    offices.step(2, [false, false]);
    expect(offices.progress()[0]).toBeCloseTo(0.5);
    expect(offices.step(2, [true, true])).toEqual([0]);
    expect(offices.step(10, [true, true])).toEqual([1]);
    expect(offices.claimed).toBe(2);
    expect(offices.progress()).toEqual([1, 1]);
  });
});

describe('recortes en el guion', () => {
  const office: MissionAnchor = { u: 0.2, v: 0.2 };
  let inside = false;
  const world: MissionWorld = {
    playerAlive: 5,
    presence: (at) => ((at as { u: number }).u === 0.2 && inside ? { player: 2, enemy: 0 } : { player: 0, enemy: 0 }),
    tagAlive: () => 0,
    tagSpawned: () => 0,
    tagArrived: () => 0,
    joined: () => 0,
  };
  const script: MissionScript = {
    level: 1,
    player: [],
    enemy: [],
    cuts: { every: 20, order: ['speed'], offices: [office], officeSeconds: 3 },
    steps: [{ title: 'Ministerios', hint: 'Faltan {n}', objective: { kind: 'offices', count: 1 } }],
  };

  it('corta, el ministerio devuelve y el paso de ministerios se cumple', () => {
    const runner = new MissionRunner(script);
    runner.start();
    expect(runner.step(20, world)).toEqual([{ type: 'cut', kind: 'speed' }]);
    expect(runner.cutBonus.speed).toBe(cutEffects.speed.speed);
    expect(runner.snapshot(world)?.hint).toBe('Faltan 1');
    inside = true;
    expect(runner.step(3, world)).toEqual([{ type: 'restore', kind: 'speed', office: 0 }, { type: 'stepDone', index: 0 }, { type: 'won' }]);
    expect(runner.cutBonus).toEqual({ dmg: 1, taken: 1, speed: 1 });
  });

  it('el guion puede cortar en el acto', () => {
    const runner = new MissionRunner(script);
    runner.start();
    expect(runner.cutNow('armor')).toEqual([{ type: 'cut', kind: 'armor' }]);
    expect(runner.snapshot(world)?.cuts?.cuts).toEqual(['armor']);
  });
});
