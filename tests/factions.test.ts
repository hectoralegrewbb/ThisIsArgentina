import { describe, expect, it } from 'vitest';
import type { AbilityHost } from '../src/abilities/abilityHost';
import { abilityEffects, castAbility } from '../src/abilities/effects';
import { createNavGrid } from '../src/core/pathfinding';
import { factions, getFaction } from '../src/factions';
import { EnemyAi, type AiWorld } from '../src/match/enemyAi';
import { difficulties } from '../src/match/rules';
import { BattleSim, type SimEvent } from '../src/units/battleSim';
import { modProduct, passiveMult, pushMod, type TraitUnit } from '../src/units/traits';

/** Doble del host: anota cada llamada para revisar qué hizo la habilidad. */
function recordingHost(overrides: Partial<AbilityHost> = {}): { host: AbilityHost; calls: Array<[string, unknown[]]> } {
  const calls: Array<[string, unknown[]]> = [];
  const log =
    <T>(name: string, value: T) =>
    (...args: unknown[]): T => {
      calls.push([name, args]);
      return value;
    };
  const host: AbilityHost = {
    team: 'player',
    focus: () => ({ col: 10, row: 10 }),
    spawnTemporary: log('spawnTemporary', undefined),
    buffTeam: log('buffTeam', undefined),
    strike: log('strike', undefined),
    densestFoes: log('densestFoes', { col: 12, row: 12 }),
    nearestFoeStructure: log('nearestFoeStructure', { id: 'base', isBase: true }),
    disableStructure: log('disableStructure', undefined),
    convertStructure: log('convertStructure', undefined),
    barricade: log('barricade', true),
    pauseProduction: log('pauseProduction', undefined),
    discount: log('discount', undefined),
    boostIncome: log('boostIncome', undefined),
    grantInfluence: log('grantInfluence', undefined),
    stealInfluence: log('stealInfluence', 0),
    visual: log('visual', undefined),
    announce: log('announce', undefined),
    ...overrides,
  };
  return { host, calls };
}

const named = (calls: Array<[string, unknown[]]>, name: string) => calls.filter(([call]) => call === name).map(([, args]) => args);

describe('facciones', () => {
  it('cada facción tiene sus 3 habilidades con efecto, en orden de nivel', () => {
    for (const faction of Object.values(factions)) {
      expect(faction.abilities.map((ability) => ability.level)).toEqual([1, 2, 3]);
      for (const ability of faction.abilities) {
        expect(abilityEffects[ability.id], ability.id).toBeTypeOf('function');
        const { host, calls } = recordingHost();
        expect(castAbility(ability.id, host)).toBe(true);
        expect(calls.length, ability.id).toBeGreaterThan(0);
      }
      const mix = faction.aiMix.melee + faction.aiMix.ranged + faction.aiMix.tank;
      expect(mix).toBeCloseTo(1);
    }
  });

  it('Movilización suma 5 militantes temporales', () => {
    const { host, calls } = recordingHost();
    castAbility('movilizacion', host);
    expect(named(calls, 'spawnTemporary')).toEqual([['melee', 5, 20]]);
  });

  it('Huelga General frena la producción rival y lo hace más lento', () => {
    const { host, calls } = recordingHost();
    castAbility('huelgaGeneral', host);
    expect(named(calls, 'pauseProduction')).toEqual([['foe', 15]]);
    expect(named(calls, 'buffTeam')).toEqual([['foe', 'speed', 0.7, 8, 'huelgaGeneral']]);
  });

  it('Sabotaje a la base también frena su producción; sin edificios avisa', () => {
    const base = recordingHost();
    castAbility('sabotaje', base.host);
    expect(named(base.calls, 'disableStructure')).toEqual([['base', 10]]);
    expect(named(base.calls, 'pauseProduction')).toEqual([['foe', 10]]);
    const empty = recordingHost({ nearestFoeStructure: () => null });
    castAbility('sabotaje', empty.host);
    expect(named(empty.calls, 'announce')).toHaveLength(1);
  });

  it('Privatización toma un edificio o, si no hay, se lleva Influencia', () => {
    const withTarget = recordingHost({ nearestFoeStructure: () => ({ id: 'outpost', isBase: false }) });
    castAbility('privatizacion', withTarget.host);
    expect(named(withTarget.calls, 'convertStructure')).toEqual([['outpost', 5]]);
    const without = recordingHost({ nearestFoeStructure: () => null });
    castAbility('privatizacion', without.host);
    expect(named(without.calls, 'stealInfluence')).toEqual([[120]]);
  });

  it('Fuego de Supresión dispara 3 andanadas sobre el grupo más denso', () => {
    const { host, calls } = recordingHost();
    castAbility('fuegoDeSupresion', host);
    expect(named(calls, 'strike')).toHaveLength(3);
  });
});

describe('modificadores y pasivas', () => {
  it('la misma fuente renueva y no se apila', () => {
    let mods = pushMod([], { stat: 'dmg', mult: 1.3, until: 5, source: 'relato' }, 0);
    mods = pushMod(mods, { stat: 'dmg', mult: 1.3, until: 8, source: 'relato' }, 1);
    expect(mods).toHaveLength(1);
    expect(modProduct(mods, 'dmg', 2)).toBeCloseTo(1.3);
    mods = pushMod(mods, { stat: 'dmg', mult: 1.2, until: 8, source: 'otra' }, 2);
    expect(modProduct(mods, 'dmg', 3)).toBeCloseTo(1.56);
    expect(modProduct(mods, 'dmg', 9)).toBe(1);
  });

  const unit = (id: string, defId: string, col: number, extra: Partial<TraitUnit> = {}): TraitUnit => ({ id, team: 'player', defId, pos: { col, row: 0 }, hp: 100, isStatic: false, dormant: false, ...extra });

  it('Militante de Base pega más en grupo, con tope', () => {
    const solo = unit('a', 'militanteDeBase', 0);
    expect(passiveMult(solo, 'dmg', [solo])).toBe(1);
    const crowd = Array.from({ length: 10 }, (_, i) => unit(`b${i}`, 'militanteDeBase', 0.1 * i));
    expect(passiveMult(solo, 'dmg', [solo, ...crowd])).toBeCloseTo(1.36);
  });

  it('las auras no se apilan y no irradian en obra', () => {
    const target = unit('a', 'militanteDeRed', 0);
    const movil = unit('m', 'movilDeComunicaciones', 1);
    const centro = unit('c', 'centroDeComunicacion', 2, { isStatic: true });
    expect(passiveMult(target, 'dmg', [target, movil, centro])).toBeCloseTo(1.18 * 1.35);
    expect(passiveMult(target, 'dmg', [target, { ...centro, dormant: true }])).toBe(1);
  });

  it('la Infantería de Línea recibe menos daño', () => {
    const soldier = unit('a', 'infanteriaDeLinea', 0);
    expect(passiveMult(soldier, 'taken', [soldier])).toBeCloseTo(0.8);
  });
});

describe('simulación con habilidades', () => {
  const peronismo = getFaction('peronismo');
  const setup = () => new BattleSim(createNavGrid(24, 24, []), { player: { col: 3, row: 20 }, enemy: { col: 20, row: 3 } });
  const run = (sim: BattleSim, seconds: number): SimEvent[] => {
    const events: SimEvent[] = [];
    for (let t = 0; t < seconds; t += 0.05) events.push(...sim.step(0.05));
    return events;
  };

  it('el escudo reduce a la mitad el daño recibido', () => {
    const plain = setup();
    const shielded = setup();
    [plain, shielded].forEach((sim) => {
      sim.addUnit({ id: 'p', team: 'player', def: peronismo.units.ranged, pos: { col: 10, row: 10 }, order: { kind: 'guard', anchor: { col: 10, row: 10 } } });
      sim.addUnit({ id: 'e', team: 'enemy', def: peronismo.units.ranged, pos: { col: 12, row: 10 }, order: { kind: 'guard', anchor: { col: 12, row: 10 } } });
    });
    shielded.shieldUnits(['p'], 30);
    run(plain, 3);
    run(shielded, 3);
    const lost = (sim: BattleSim) => sim.get('p')!.maxHp - sim.get('p')!.hp;
    expect(lost(plain)).toBeGreaterThan(0);
    // Cada golpe se redondea a entero: con tres golpes la mitad puede correrse hasta un punto y medio.
    expect(Math.abs(lost(shielded) - lost(plain) / 2)).toBeLessThanOrEqual(1.5);
  });

  it('el daño en área pega solo a rivales dentro del radio', () => {
    const sim = setup();
    sim.addUnit({ id: 'near', team: 'enemy', def: peronismo.units.melee, pos: { col: 10, row: 10 } });
    sim.addUnit({ id: 'far', team: 'enemy', def: peronismo.units.melee, pos: { col: 16, row: 10 } });
    sim.addUnit({ id: 'mine', team: 'player', def: peronismo.units.melee, pos: { col: 10.5, row: 10 } });
    sim.damageArea('player', { col: 10, row: 10 }, 1.8, 30);
    expect(sim.get('near')!.hp).toBe(sim.get('near')!.maxHp - 30);
    expect(sim.get('far')!.hp).toBe(sim.get('far')!.maxHp);
    expect(sim.get('mine')!.hp).toBe(sim.get('mine')!.maxHp);
  });

  it('la mejora de nivel sube vida y daño de las vivas', () => {
    const sim = setup();
    const unit = sim.addUnit({ id: 'a', team: 'player', def: peronismo.units.melee, pos: { col: 5, row: 5 } });
    const { maxHp, dmg } = unit;
    sim.upgrade('player', peronismo.units.melee.id, 1.25, 1.2);
    expect(unit.maxHp).toBe(Math.round(maxHp * 1.25));
    expect(unit.hp).toBe(unit.maxHp);
    expect(unit.dmg).toBe(Math.round(dmg * 1.2));
  });
});

describe('IA con habilidades', () => {
  const world = (overrides: Partial<AiWorld>): AiWorld => ({
    time: 0,
    influence: 0,
    population: 0,
    populationCap: 20,
    queueLength: 0,
    costs: { melee: 50, ranged: 60, tank: 150 },
    structureCost: 100,
    canBuild: false,
    structures: 0,
    units: [],
    foes: [],
    points: [],
    home: { col: 17, row: 6 },
    foeHome: { col: 6, row: 17 },
    objective: { col: 12, row: 12 },
    objectiveHolder: null,
    abilities: [],
    engaged: 0,
    upgradesOwned: 0,
    upgrades: [],
    ...overrides,
  });
  const cast = (ai: EnemyAi, w: AiWorld) => ai.think(w).find((command) => command.type === 'cast');

  it('guarda las de combate para cuando pelea y usa las otras apenas están', () => {
    const combat = [{ ready: true, use: 'combat' as const }];
    expect(cast(new EnemyAi(difficulties.normal), world({ abilities: combat, engaged: 0 }))).toBeUndefined();
    expect(cast(new EnemyAi(difficulties.normal), world({ abilities: combat, engaged: 4 }))).toEqual({ type: 'cast', slot: 0 });
    const economy = [{ ready: false, use: 'anytime' as const }, { ready: true, use: 'anytime' as const }];
    expect(cast(new EnemyAi(difficulties.normal), world({ abilities: economy }))).toEqual({ type: 'cast', slot: 1 });
  });

  it('produce según la mezcla de su facción', () => {
    const ai = new EnemyAi(difficulties.normal, { melee: 0, ranged: 0, tank: 1 });
    expect(ai.think(world({ influence: 500 }))).toContainEqual({ type: 'produce', role: 'tank' });
  });
});
