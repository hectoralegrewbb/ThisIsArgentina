import { describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { GameClock } from '../src/core/gameClock';
import { createGameEvents } from '../src/core/events';
import { createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { createNavGrid } from '../src/core/pathfinding';
import { createStore } from '../src/core/store';
import { getFaction } from '../src/factions';
import { EnemyAi, type AiWorld } from '../src/match/enemyAi';
import { difficulties } from '../src/match/rules';
import { basePopulationCap, noUpgrades, offerFor, shopBonuses, upgradeById } from '../src/match/shop';
import { BattleSim } from '../src/units/battleSim';

const prefs = { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 };

describe('tienda: ofertas y bonus', () => {
  it('ofrece el nivel que sigue según nivel de facción e Influencia', () => {
    const ataque = upgradeById.ataque;
    const owned = noUpgrades();
    expect(offerFor(ataque, owned, 0, 50).status).toBe('poor');
    expect(offerFor(ataque, owned, 0, 500)).toMatchObject({ tier: 1, cost: 120, status: 'available' });
    expect(offerFor(ataque, { ...owned, ataque: 1 }, 0, 500)).toMatchObject({ tier: 2, status: 'locked', needsLevel: 1 });
    expect(offerFor(ataque, { ...owned, ataque: 3 }, 3, 9999).status).toBe('maxed');
  });

  it('los bonus suman por nivel comprado', () => {
    const bonus = shopBonuses({ ...noUpgrades(), ataque: 2, blindaje: 1, convocatoria: 2, recaudacion: 1 });
    expect(bonus.dmg).toBeCloseTo(1.2);
    expect(bonus.taken).toBeCloseTo(0.92);
    expect(bonus.populationCap).toBe(basePopulationCap + 10);
    expect(bonus.income).toBe(2);
    expect(shopBonuses(noUpgrades())).toMatchObject({ dmg: 1, taken: 1, speed: 1, production: 1, income: 0 });
  });
});

describe('tienda: compra del jugador', () => {
  const setup = () => {
    const store = createStore(createInitialState('peronismo', prefs));
    const events = createGameEvents();
    const actions = new GameActions(store, events, createHaptics({ vibrate: vi.fn(() => true) }), new GameClock(() => 0));
    return { store, events, actions };
  };

  it('cobra, sube el nivel de la mejora y avisa', () => {
    const { store, events, actions } = setup();
    const bought = vi.fn();
    events.on('upgradeBought', bought);
    store.setState({ influence: 300 });
    expect(actions.buyUpgrade('convocatoria')).toBe(true);
    expect(store.getState().influence).toBe(200);
    expect(store.getState().upgrades.convocatoria).toBe(1);
    expect(store.getState().populationCap).toBe(basePopulationCap + 5);
    expect(bought).toHaveBeenCalledWith({ id: 'convocatoria', tier: 1 });
  });

  it('no compra sin plata ni sin el nivel pedido', () => {
    const { store, actions } = setup();
    store.setState({ influence: 50 });
    expect(actions.buyUpgrade('ataque')).toBe(false);
    store.setState({ influence: 999, upgrades: { ...noUpgrades(), ataque: 1 } });
    expect(actions.buyUpgrade('ataque')).toBe(false);
    expect(store.getState().influence).toBe(999);
  });
});

describe('tienda: simulación e IA', () => {
  const peronismo = getFaction('peronismo');

  it('el blindaje del bando baja el daño recibido', () => {
    const fight = (taken: number) => {
      const sim = new BattleSim(createNavGrid(24, 24, []), { player: { col: 3, row: 20 }, enemy: { col: 20, row: 3 } });
      sim.addUnit({ id: 'p', team: 'player', def: peronismo.units.ranged, pos: { col: 10, row: 10 }, order: { kind: 'guard', anchor: { col: 10, row: 10 } } });
      sim.addUnit({ id: 'e', team: 'enemy', def: peronismo.units.ranged, pos: { col: 12, row: 10 }, order: { kind: 'guard', anchor: { col: 12, row: 10 } } });
      sim.setTeamBonus('player', { dmg: 1, taken, speed: 1 });
      for (let t = 0; t < 3; t += 0.05) sim.step(0.05);
      return sim.get('p')!.maxHp - sim.get('p')!.hp;
    };
    expect(fight(1)).toBeGreaterThan(0);
    // Cada golpe se redondea a entero: con tres golpes la mitad puede correrse hasta un punto y medio.
    expect(Math.abs(fight(0.5) - fight(1) / 2)).toBeLessThanOrEqual(1.5);
  });

  const world = (overrides: Partial<AiWorld>): AiWorld => ({
    time: 0,
    influence: 0,
    population: 20,
    populationCap: 20,
    queueLength: 0,
    costs: { melee: 50, ranged: 60, tank: 150 },
    structureCost: 100,
    canBuild: false,
    structures: 0,
    units: [],
    foes: [],
    points: [],
    home: { col: 20, row: 3 },
    foeHome: { col: 3, row: 20 },
    objective: { col: 12, row: 12 },
    objectiveHolder: null,
    abilities: [],
    engaged: 0,
    upgradesOwned: 0,
    upgrades: [
      { id: 'marcha', cost: 100 },
      { id: 'ataque', cost: 120 },
    ],
    ...overrides,
  });
  const upgradeOf = (ai: EnemyAi, w: AiWorld) => ai.think(w).find((command) => command.type === 'upgrade');

  it('la IA compra por prioridad, guarda reserva y respeta su tope', () => {
    expect(upgradeOf(new EnemyAi(difficulties.normal), world({ influence: 400 }))).toEqual({ type: 'upgrade', id: 'ataque' });
    expect(upgradeOf(new EnemyAi(difficulties.normal), world({ influence: 150 }))).toBeUndefined();
    expect(upgradeOf(new EnemyAi(difficulties.easy), world({ influence: 400, upgradesOwned: 2 }))).toBeUndefined();
  });
});
