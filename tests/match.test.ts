import { describe, expect, it } from 'vitest';
import { stepCapture, stepObjective, type CaptureState } from '../src/match/capture';
import { Alliances, modes } from '../src/core/teams';
import { EnemyAi, type AiWorld } from '../src/match/enemyAi';
import { ProductionQueue } from '../src/match/productionQueue';
import { difficulties, incomePerSecond, matchRules } from '../src/match/rules';

describe('captura de puntos', () => {
  it('un bando solo lo toma en captureSeconds', () => {
    let state: CaptureState = { owner: null, progress: 0 };
    let event = null as string | null;
    for (let t = 0; t < matchRules.captureSeconds + 0.1; t += 0.1) {
      const result = stepCapture(state, { player: 1, enemy: 0 }, 0.1);
      state = result.state;
      event = result.event ?? event;
    }
    expect(state).toMatchObject({ owner: 'player', progress: 1 });
    expect(event).toBe('captured');
  });

  it('disputado no avanza y el rival primero lo neutraliza', () => {
    const owned = { owner: 'player' as const, progress: 1 };
    expect(stepCapture(owned, { player: 2, enemy: 1 }, 1).state).toEqual(owned);
    let state: CaptureState = owned;
    let events: string[] = [];
    for (let i = 0; i < 70; i += 1) {
      const result = stepCapture(state, { player: 0, enemy: 1 }, 0.1);
      state = result.state;
      if (result.event) events = [...events, result.event];
    }
    expect(events).toEqual(['neutralized']);
    expect(state.owner).toBeNull();
  });

  it('un punto propio a medio perder se recupera solo', () => {
    const result = stepCapture({ owner: 'enemy', progress: 0.5 }, { player: 0, enemy: 0 }, 1);
    expect(result.state.progress).toBeGreaterThan(0.5);
  });

  it('en 2 vs 2 los aliados empujan juntos y no se la sacan entre ellos', () => {
    const twoVsTwo = new Alliances(modes.twoVsTwo);
    const owned: CaptureState = { owner: 'player', progress: 1 };
    expect(stepCapture(owned, { third: 2 }, 5, twoVsTwo).state).toEqual(owned);
    const together = stepCapture({ owner: null, progress: 0 }, { player: 1, third: 1 }, 1, twoVsTwo).state.progress;
    const alone = stepCapture({ owner: null, progress: 0 }, { player: 1 }, 1, twoVsTwo).state.progress;
    expect(together).toBeGreaterThan(alone);
  });

  it('en todos contra todos dos rivales cerca la dejan disputada', () => {
    const ffa = new Alliances(modes.freeForAll);
    const half: CaptureState = { owner: null, claimant: 'third', progress: 0.4 };
    expect(stepCapture(half, { third: 1, fourth: 1 }, 1, ffa).state).toEqual(half);
    const pushed = stepCapture(half, { fourth: 1 }, 1, ffa).state;
    expect(pushed).toMatchObject({ claimant: 'third' });
    expect(pushed.progress).toBeLessThan(0.4);
  });
});

describe('Casa Rosada', () => {
  it('gana quien la sostiene 30 s sin disputa', () => {
    let state = { holder: null as 'player' | 'enemy' | 'third' | 'fourth' | null, held: 0 };
    let won = false;
    for (let t = 0; t < matchRules.objectiveSeconds + 1; t += 0.5) {
      const result = stepObjective(state, { player: 1, enemy: 0 }, 0.5);
      state = result.state;
      won ||= result.event === 'won';
    }
    expect(won).toBe(true);
  });

  it('con los dos adentro se pausa; vacía se reinicia', () => {
    const held = { holder: 'player' as const, held: 12 };
    expect(stepObjective(held, { player: 1, enemy: 1 }, 1).state.held).toBe(12);
    expect(stepObjective(held, { player: 0, enemy: 0 }, 1)).toMatchObject({ state: { holder: null, held: 0 }, event: 'lost' });
  });

  it('en 2 vs 2 el aliado releva sin cortar el reloj', () => {
    const twoVsTwo = new Alliances(modes.twoVsTwo);
    const relay = stepObjective({ holder: 'player', held: 10 }, { third: 1 }, 1, twoVsTwo);
    expect(relay).toMatchObject({ state: { holder: 'third', held: 11 }, event: null });
  });
});

describe('cola de producción', () => {
  it('saca en orden y respeta el tope', () => {
    const queue = new ProductionQueue();
    expect(queue.enqueue('melee', 2)).toBe(true);
    queue.enqueue('tank', 3);
    expect(queue.step(1)).toEqual([]);
    expect(queue.progress).toBeCloseTo(0.5);
    expect(queue.step(4)).toEqual(['melee', 'tank']);
    for (let i = 0; i < matchRules.queueLimit; i += 1) queue.enqueue('ranged', 1);
    expect(queue.enqueue('ranged', 1)).toBe(false);
  });
});

describe('economía', () => {
  it('base más puntos más edificios', () => {
    expect(incomePerSecond(0, 0)).toBe(matchRules.baseIncome);
    expect(incomePerSecond(2, 2)).toBe(matchRules.baseIncome + 2 * matchRules.pointIncome + 2);
  });
});

describe('IA rival', () => {
  const world = (overrides: Partial<AiWorld> = {}): AiWorld => ({
    time: 0,
    influence: 0,
    population: 0,
    populationCap: 20,
    queueLength: 0,
    costs: { melee: 50, ranged: 60, tank: 150 },
    structureCost: 100,
    canBuild: true,
    structures: 0,
    units: [],
    foes: [],
    points: [
      { pos: { col: 18, row: 12 }, owner: null },
      { pos: { col: 12, row: 4 }, owner: null },
      { pos: { col: 6, row: 12 }, owner: 'foe' },
    ],
    home: { col: 17, row: 6.5 },
    foeHome: { col: 6.5, row: 17 },
    objective: { col: 12.5, row: 12 },
    objectiveHolder: null,
    abilities: [],
    engaged: 0,
    upgradesOwned: 0,
    upgrades: [],
    ...overrides,
  });
  const idle = (n: number, col = 17, row = 7) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, role: 'melee' as const, pos: { col: col + i * 0.1, row }, idle: true }));

  it('produce si le alcanza y ahorra si no', () => {
    const ai = new EnemyAi(difficulties.normal);
    expect(ai.think(world({ influence: 200 }))).toContainEqual({ type: 'produce', role: 'melee' });
    expect(ai.think(world({ influence: 10 })).some((c) => c.type === 'produce')).toBe(false);
  });

  it('alterna con la tropa nueva del rol cuando ya está abierta', () => {
    const ai = new EnemyAi(difficulties.normal);
    const altCosts = { melee: 60, ranged: 70, tank: 160 };
    const produced = (level: number) =>
      ai.think(world({ influence: 400, level, altCosts })).find((c) => c.type === 'produce');
    expect(produced(0)).toEqual({ type: 'produce', role: 'melee' });
    // La segunda de melee sería nueva, pero en nivel 0 sigue cerrada.
    expect(produced(0)).toEqual({ type: 'produce', role: 'melee' });
    const fresh = new EnemyAi(difficulties.normal);
    const first = fresh.think(world({ influence: 400, level: 1, altCosts })).find((c) => c.type === 'produce');
    const second = fresh.think(world({ influence: 400, level: 1, altCosts })).find((c) => c.type === 'produce');
    expect(first).toEqual({ type: 'produce', role: 'melee' });
    expect(second).toEqual({ type: 'produce', role: 'melee', alt: true });
  });

  it('manda escuadras de 2 a los puntos libres más cercanos', () => {
    const ai = new EnemyAi(difficulties.normal);
    const orders = ai.think(world({ units: idle(4) })).filter((c) => c.type === 'order');
    expect(orders).toHaveLength(2);
    expect(orders.every((c) => c.type === 'order' && c.reason === 'capture' && c.ids.length === 2)).toBe(true);
  });

  it('defiende cuando el jugador llega a su base', () => {
    const ai = new EnemyAi(difficulties.normal);
    const commands = ai.think(world({ units: idle(3), foes: [{ col: 16, row: 8 }] }));
    expect(commands.find((c) => c.type === 'order')).toMatchObject({ reason: 'defend' });
  });

  it('larga la oleada a tiempo y cada vez más grande', () => {
    const profile = difficulties.normal;
    const ai = new EnemyAi(profile);
    const commands = ai.think(world({ time: profile.firstWaveAt, units: idle(profile.waveSize), points: [] }));
    const wave = commands.find((c) => c.type === 'order' && c.reason === 'wave');
    expect(wave).toBeDefined();
    expect(ai.wavesSent).toBe(1);
    expect(ai.think(world({ time: profile.firstWaveAt + 1, units: idle(profile.waveSize), points: [] })).some((c) => c.type === 'order' && c.reason === 'wave')).toBe(false);
  });

  it('fácil da 15% más de aire para arrancar', () => {
    const easy = difficulties.easy;
    expect(easy.incomeScale).toBeLessThanOrEqual(0.75 * 0.86);
    expect(easy.thinkEvery).toBeGreaterThanOrEqual(2 / 0.86);
    expect(easy.firstWaveAt).toBeGreaterThanOrEqual(150 / 0.86);
    expect(easy.waveEvery).toBeGreaterThanOrEqual(80 / 0.86);
    expect(easy.buildAfter).toBeGreaterThanOrEqual(240 / 0.86);
  });

  it('va a la Casa Rosada si el jugador la tiene', () => {
    const ai = new EnemyAi(difficulties.easy);
    const commands = ai.think(world({ units: idle(2), objectiveHolder: 'foe', points: [] }));
    expect(commands.find((c) => c.type === 'order')).toMatchObject({ reason: 'objective' });
  });

  it('construye cuando le toca y tiene con qué', () => {
    const profile = difficulties.normal;
    const ai = new EnemyAi(profile);
    expect(ai.think(world({ time: profile.buildAfter, influence: 400, queueLength: 2 }))).toContainEqual({ type: 'build' });
    expect(ai.think(world({ time: 0, influence: 400, queueLength: 2 }))).not.toContainEqual({ type: 'build' });
  });
});
