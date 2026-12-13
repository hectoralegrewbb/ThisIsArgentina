import { describe, expect, it } from 'vitest';
import { clearGrace, clearPace, clearRadius, MissionRunner, type MissionWorld } from '../src/story/missionRunner';
import type { MissionObjective, MissionScript, MissionStep } from '../src/story/missionScript';

/** Mundo de mentira: cada prueba ajusta lo que necesita. */
function fakeWorld(over: Partial<MissionWorld> = {}): MissionWorld {
  return {
    playerAlive: 5,
    presence: () => ({ player: 0, enemy: 0 }),
    tagAlive: () => 0,
    tagSpawned: () => 0,
    tagArrived: () => 0,
    joined: () => 0,
    ...over,
  };
}

const step = (objective: MissionObjective, extra: Partial<MissionStep> = {}): MissionStep => ({ title: 'Paso', hint: 'Faltan {n}', objective, ...extra });

const script = (steps: MissionStep[], extra: Partial<MissionScript> = {}): MissionScript => ({
  level: 1,
  player: [],
  enemy: [],
  steps,
  ...extra,
});

const types = (outputs: { type: string }[]): string[] => outputs.map((o) => o.type);

describe('MissionRunner', () => {
  it('reach: pasa de paso al llegar y gana en el último', () => {
    const runner = new MissionRunner(script([step({ kind: 'reach', at: { u: 0.5, v: 0.5 } }), step({ kind: 'reach', at: { point: 'Obelisco' } })]));
    expect(types(runner.start())).toEqual(['stepStarted']);
    expect(runner.step(1, fakeWorld())).toEqual([]);
    const there = fakeWorld({ presence: () => ({ player: 1, enemy: 0 }) });
    expect(types(runner.step(1, there))).toEqual(['stepDone', 'stepStarted']);
    expect(types(runner.step(1, there))).toEqual(['stepDone', 'won']);
    expect(runner.finished).toBe(true);
  });

  it('hold: suma sin rivales, se frena con rivales y se enfría vacío', () => {
    const runner = new MissionRunner(script([step({ kind: 'hold', at: { u: 0.5, v: 0.5 }, seconds: 10 })]));
    runner.start();
    let presence = { player: 2, enemy: 0 };
    // Un rival anda cerca (fuera del lugar): el reloj corre a ritmo normal.
    const world = fakeWorld({ presence: (_at, radius) => (radius >= clearRadius ? { ...presence, enemy: 1 } : presence) });
    runner.step(4, world);
    expect(runner.snapshot(world)?.counter).toBe('6 s');
    presence = { player: 2, enemy: 1 };
    runner.step(4, world);
    expect(runner.snapshot(world)?.progress).toBeCloseTo(0.4);
    presence = { player: 0, enemy: 0 };
    runner.step(4, world);
    expect(runner.snapshot(world)?.progress).toBeCloseTo(0.2);
    presence = { player: 1, enemy: 0 };
    expect(types(runner.step(8, world))).toContain('won');
  });

  it('hold despejado: sin oleadas por venir ni rivales cerca o en camino, el reloj corre más rápido y avisa una vez', () => {
    const wave = { after: 2, event: { alert: 'Llegan' } };
    const runner = new MissionRunner(script([step({ kind: 'hold', at: { u: 0.5, v: 0.5 }, seconds: 40 }, { waves: [wave] })]));
    runner.start();
    const world = fakeWorld({ presence: () => ({ player: 2, enemy: 0 }), enemyAlive: 3, enemyIncoming: 3 });
    // Antes de la oleada, ritmo normal aunque no haya nadie cerca.
    expect(types(runner.step(1, world))).not.toContain('clear');
    expect(runner.snapshot(world)?.counter).toBe('39 s');
    expect(types(runner.step(1, world))).toContain('wave');
    // La oleada viene en camino: no se apura.
    runner.step(4, world);
    expect(runner.snapshot(world)?.counter).toBe('34 s');
    // Llegó y cayó afuera del lugar; pasan los segundos de gracia y recién ahí se apura.
    world.enemyIncoming = 0;
    expect(types(runner.step(clearGrace, world))).not.toContain('clear');
    expect(runner.snapshot(world)?.counter).toBe(`${34 - clearGrace} s`);
    expect(types(runner.step(1, world))).toContain('clear');
    expect(runner.snapshot(world)?.counter).toBe(`${34 - clearGrace - clearPace} s`);
    expect(types(runner.step(1, world))).not.toContain('clear');
  });

  it('survive despejado: con rivales vivos el reloj no se apura, sin ninguno sí', () => {
    const runner = new MissionRunner(script([step({ kind: 'survive', seconds: 30 })]));
    runner.start();
    const world = fakeWorld({ enemyAlive: 3 });
    runner.step(5, world);
    expect(runner.snapshot(world)?.counter).toBe('25 s');
    world.enemyAlive = 0;
    runner.step(clearGrace, world);
    runner.step(1, world);
    expect(runner.snapshot(world)?.counter).toBe(`${25 - clearGrace - clearPace} s`);
  });

  it('holdAll con menos tropa que lugares: siguen bajando refuerzos aunque se pase el máximo', () => {
    const event = { alert: 'Vecinos' };
    const places = [{ u: 0.2, v: 0.2 }, { u: 0.5, v: 0.5 }, { u: 0.8, v: 0.8 }];
    const runner = new MissionRunner(script([step({ kind: 'holdAll', at: places, seconds: 60 }, { reinforce: { every: 10, max: 1, event } })]));
    runner.start();
    const count = (outputs: { type: string }[]) => types(outputs).filter((type) => type === 'reinforce').length;
    const full = fakeWorld({ playerAlive: 5 });
    expect(count(runner.step(10, full))).toBe(1);
    expect(count(runner.step(20, full))).toBe(0);
    const short = fakeWorld({ playerAlive: 2 });
    expect(count(runner.step(1, short))).toBe(1);
    expect(count(runner.step(1, short))).toBe(0);
    expect(count(runner.step(5, short))).toBe(1);
  });

  it('escortContinues: dice si la misma escolta sigue en un paso siguiente', () => {
    const runner = new MissionRunner(
      script([
        step({ kind: 'escort', tag: 'tractores', at: { point: 'Cruce' } }),
        step({ kind: 'escort', tag: 'tractores', at: { point: 'Pueblo' } }),
        step({ kind: 'hold', at: { point: 'Pueblo' }, seconds: 10 }),
      ]),
    );
    runner.start();
    expect(runner.escortContinues('tractores')).toBe(true);
    expect(runner.escortContinues('rulo')).toBe(false);
  });

  it('reinforce: bajan refuerzos cada tanto, hasta el máximo, y se reinicia con el paso', () => {
    const event = { alert: 'Vecinos' };
    const hold = step({ kind: 'hold', at: { u: 0.5, v: 0.5 }, seconds: 100 }, { reinforce: { every: 10, max: 2, event } });
    const runner = new MissionRunner(script([hold]));
    runner.start();
    const count = (outputs: { type: string }[]) => types(outputs).filter((type) => type === 'reinforce').length;
    expect(count(runner.step(9, fakeWorld()))).toBe(0);
    expect(count(runner.step(1, fakeWorld()))).toBe(1);
    expect(count(runner.step(25, fakeWorld()))).toBe(1);
    expect(count(runner.step(30, fakeWorld()))).toBe(0);
  });

  it('holdAll: cuenta solo si todos los lugares están tomados', () => {
    const places = [{ u: 0.2, v: 0.2 }, { u: 0.8, v: 0.8 }];
    const runner = new MissionRunner(script([step({ kind: 'holdAll', at: places, seconds: 5 })]));
    runner.start();
    let taken = 1;
    const world = fakeWorld({ presence: (at) => ((at as { u: number }).u < 0.5 || taken === 2 ? { player: 1, enemy: 0 } : { player: 0, enemy: 0 }) });
    runner.step(3, world);
    expect(runner.snapshot(world)?.progress).toBe(0);
    taken = 2;
    expect(types(runner.step(5, world))).toContain('won');
  });

  it('collect: marca cada lugar una vez, congela los precios y pasa con todos', () => {
    const places = [{ u: 0.2, v: 0.2 }, { u: 0.8, v: 0.8 }];
    const prices = { item: 'Pan', start: 100, rise: 2, every: 5, limit: 1000, freezeOnCollect: 10 };
    const runner = new MissionRunner(script([step({ kind: 'collect', at: places })], { prices }));
    runner.start();
    let near = 0.2;
    const world = fakeWorld({ presence: (at) => ((at as { u: number }).u === near ? { player: 1, enemy: 0 } : { player: 0, enemy: 0 }) });
    expect(runner.step(1, world)).toEqual([{ type: 'collected', index: 0, place: 0 }]);
    expect(runner.step(1, world)).toEqual([]);
    expect(runner.snapshot(world)?.collected).toEqual([0]);
    expect(runner.snapshot(world)?.price?.frozen).toBe(8);
    near = 0.8;
    expect(types(runner.step(1, world))).toEqual(['collected', 'stepDone', 'won']);
  });

  it('prices: remarca, los súper tomados lo frenan y al pasar el límite se pierde', () => {
    const stores = [{ u: 0.2, v: 0.2 }, { u: 0.8, v: 0.8 }];
    const prices = { item: 'Leche', start: 100, rise: 2, every: 5, limit: 400, stores };
    const runner = new MissionRunner(script([step({ kind: 'survive', seconds: 999 })], { prices }));
    runner.start();
    let held = 0;
    const world = fakeWorld({ presence: (at) => ((at as { u: number }).u < held ? { player: 1, enemy: 0 } : { player: 0, enemy: 0 }) });
    expect(runner.step(5, world)).toEqual([{ type: 'priceUp', level: 1, value: 200 }]);
    held = 1;
    expect(runner.step(50, world)).toEqual([]);
    held = 0.5;
    expect(runner.step(5, world)).toEqual([]);
    expect(runner.step(5, world)).toEqual([{ type: 'lost', reason: 'prices' }]);
  });

  it('freezePrices en un evento para el cartel', () => {
    const prices = { item: 'Pan', start: 100, rise: 2, every: 5, limit: 400 };
    const runner = new MissionRunner(script([step({ kind: 'survive', seconds: 999 })], { prices }));
    runner.start();
    runner.freezePrices(Infinity);
    expect(runner.step(60, fakeWorld())).toEqual([]);
    expect(runner.snapshot(fakeWorld())?.price?.stopped).toBe(true);
  });

  it('destroy y defeat miden lo que falta', () => {
    const runner = new MissionRunner(script([step({ kind: 'destroy', tag: 'vallas' }), step({ kind: 'defeat', count: 3 })]));
    runner.start();
    let alive = 4;
    const world = fakeWorld({ tagAlive: () => alive, tagSpawned: () => 4 });
    runner.step(1, world);
    expect(runner.snapshot(world)?.counter).toBe('4');
    alive = 0;
    expect(types(runner.step(1, world))).toEqual(['stepDone', 'stepStarted']);
    runner.addKill();
    runner.addKill();
    expect(runner.step(1, world)).toEqual([]);
    runner.addKill();
    expect(types(runner.step(1, world))).toContain('won');
  });

  it('defeat no se traba si los rivales cayeron en un paso anterior', () => {
    const runner = new MissionRunner(script([step({ kind: 'reach', at: { u: 0.5, v: 0.5 } }), step({ kind: 'defeat', count: 6 })]));
    runner.start();
    let enemyAlive = 2;
    const world = fakeWorld({ enemyAlive: 0, presence: () => ({ player: 1, enemy: 0 }) });
    // En el paso de llegar cayeron casi todos: quedan 2.
    expect(types(runner.step(1, { ...world, enemyAlive }))).toEqual(['stepDone', 'stepStarted']);
    expect(runner.step(1, { ...world, enemyAlive })).toEqual([]);
    expect(runner.snapshot({ ...world, enemyAlive })?.counter).toBe('2');
    runner.addKill();
    enemyAlive = 1;
    expect(runner.step(1, { ...world, enemyAlive })).toEqual([]);
    runner.addKill();
    enemyAlive = 0;
    expect(types(runner.step(1, { ...world, enemyAlive }))).toContain('won');
  });

  it('defeat espera las oleadas que faltan antes de achicar la cuenta', () => {
    const waves = [{ after: 10, event: { alert: 'Vienen' } }];
    const runner = new MissionRunner(script([step({ kind: 'defeat', count: 3 }, { waves })]));
    runner.start();
    const world = fakeWorld({ enemyAlive: 0 });
    expect(runner.step(1, world)).toEqual([]);
    expect(types(runner.step(10, world))).toEqual(['wave']);
    expect(types(runner.step(1, world))).toContain('won');
  });

  it('cheer no pide más amontonamientos de los que quedan', () => {
    const runner = new MissionRunner(script([step({ kind: 'cheer', count: 3 })]));
    runner.start();
    let cheered = 0;
    let crowdsClosed = 1;
    const world = (): MissionWorld => fakeWorld({ cheered, crowdsClosed });
    expect(runner.step(1, world())).toEqual([]);
    expect(runner.snapshot(world())?.counter).toBe('1');
    cheered = 1;
    crowdsClosed = 0;
    expect(types(runner.step(1, world()))).toContain('won');
  });

  it('escort: gana con la parte pedida y pierde si ya no alcanza', () => {
    const objective: MissionObjective = { kind: 'escort', tag: 'caceroleros', at: { point: 'Obelisco' }, share: 0.5 };
    let alive = 6;
    let arrived = 0;
    const world = fakeWorld({ tagSpawned: () => 6, tagAlive: () => alive, tagArrived: () => arrived });
    const winner = new MissionRunner(script([step(objective)]));
    winner.start();
    winner.step(1, world);
    expect(winner.snapshot(world)?.counter).toBe('3');
    arrived = 3;
    alive = 1;
    expect(types(winner.step(1, world))).toContain('won');

    const loser = new MissionRunner(script([step(objective)]));
    loser.start();
    arrived = 1;
    alive = 1;
    expect(loser.step(1, world)).toEqual([{ type: 'lost', reason: 'escort' }]);
  });

  it('recruit, survive y oleadas en su segundo', () => {
    let joined = 0;
    const world = fakeWorld({ joined: () => joined });
    const runner = new MissionRunner(
      script([
        step({ kind: 'recruit', count: 2 }),
        step({ kind: 'survive', seconds: 10 }, { waves: [{ after: 2, event: {} }, { after: 6, event: {} }] }),
      ]),
    );
    runner.start();
    joined = 2;
    expect(types(runner.step(1, world))).toEqual(['stepDone', 'stepStarted']);
    expect(runner.step(1, world)).toEqual([]);
    expect(runner.step(1.5, world)).toEqual([{ type: 'wave', index: 1, wave: 0 }]);
    expect(types(runner.step(4, world))).toEqual(['wave']);
    expect(types(runner.step(4, world))).toEqual(['stepDone', 'won']);
  });

  it('pierde si la columna se desarma o se acaba el tiempo', () => {
    const wiped = new MissionRunner(script([step({ kind: 'defeat', count: 1 })]));
    wiped.start();
    expect(wiped.step(0.2, fakeWorld({ playerAlive: 0 }))).toEqual([]);
    expect(wiped.step(1, fakeWorld({ playerAlive: 0 }))).toEqual([{ type: 'lost', reason: 'wiped' }]);

    const late = new MissionRunner(script([step({ kind: 'defeat', count: 1 })], { timeLimit: 5 }));
    late.start();
    expect(late.snapshot(fakeWorld())?.timeLeft).toBe(5);
    expect(late.step(6, fakeWorld())).toEqual([{ type: 'lost', reason: 'time' }]);
    expect(late.step(1, fakeWorld())).toEqual([]);
  });
});
