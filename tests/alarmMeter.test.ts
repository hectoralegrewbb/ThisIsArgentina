import { describe, expect, it } from 'vitest';
import { findPath, setBlocked } from '../src/core/pathfinding';
import { getMap } from '../src/maps';
import { buildLayout } from '../src/maps/layout';
import { AlarmMeter, inSight, lookAngle } from '../src/story/alarmMeter';
import { backDoorCells, frontDoorCells } from '../src/story/campaign/vacunatorio';
import { resolveAnchor } from '../src/story/missionAnchors';
import { MissionRunner, type MissionWorld } from '../src/story/missionRunner';
import type { MissionAnchor } from '../src/story/missionScript';
import { alarmStatus } from '../src/ui/hud/alarmBoard';

describe('AlarmMeter', () => {
  it('sube mientras te ven, baja sola y al llenarse suena y da calma', () => {
    const alarm = new AlarmMeter({ rise: 0.5, decay: 0.1, calm: 5 });
    expect(alarm.step(1, 1)).toBe(false);
    expect(alarm.snapshot()).toMatchObject({ level: 0.5, seen: true });
    expect(alarm.step(2, 0)).toBe(false);
    expect(alarm.snapshot().level).toBeCloseTo(0.3);
    expect(alarm.step(2, 1)).toBe(true);
    expect(alarm.snapshot()).toMatchObject({ trips: 1, calm: 5 });
    expect(alarm.step(3, 3)).toBe(false);
    expect(alarm.snapshot().calm).toBe(2);
  });

  it('con más gente a la vista sube más rápido, con tope', () => {
    const one = new AlarmMeter({ rise: 0.1 });
    const many = new AlarmMeter({ rise: 0.1 });
    one.step(1, 1);
    many.step(1, 9);
    expect(many.snapshot().level).toBeCloseTo(one.snapshot().level * 2);
  });

  it('con la credencial nadie te ve', () => {
    const alarm = new AlarmMeter();
    alarm.disguise(4);
    expect(alarm.step(3, 5)).toBe(false);
    expect(alarm.snapshot()).toMatchObject({ level: 0, seen: false, disguised: 1 });
    alarm.step(1, 0);
    expect(alarm.disguised).toBe(false);
  });
});

describe('cono de vista', () => {
  it('ve adelante y no a la espalda ni lejos', () => {
    const eye = { col: 5, row: 5 };
    expect(inSight(eye, 0, { col: 8, row: 5.5 })).toBe(true);
    expect(inSight(eye, 0, { col: 2, row: 5 })).toBe(false);
    expect(inSight(eye, 0, { col: 5, row: 8 })).toBe(false);
    expect(inSight(eye, 0, { col: 15, row: 5 })).toBe(false);
    expect(inSight(eye, Math.PI, { col: 5.3, row: 5 })).toBe(true);
  });

  it('caminando mira hacia donde va; quieto barre', () => {
    expect(lookAngle({ col: 0, row: 1 }, true, 3, 0)).toBeCloseTo(Math.PI / 2);
    const a = lookAngle({ col: 1, row: 0 }, false, 0, 1);
    const b = lookAngle({ col: 1, row: 0 }, false, 2, 1);
    expect(a).not.toBeCloseTo(b);
  });

  it('el cartel dice qué pasa', () => {
    const base = { level: 0.4, calm: 0, disguised: 0, trips: 0, seen: false };
    expect(alarmStatus(base)).toEqual({ state: 'quiet', text: 'Nadie te ve' });
    expect(alarmStatus({ ...base, seen: true }).state).toBe('seen');
    expect(alarmStatus({ ...base, calm: 6 }).text).toContain('6 s');
    expect(alarmStatus({ ...base, disguised: 9 })).toMatchObject({ state: 'disguised', text: 'Sos amigo · 9 s' });
  });
});

describe('alarma en el guion', () => {
  const world = (spotted: number): MissionWorld => ({
    playerAlive: 5,
    presence: () => ({ player: 0, enemy: 0 }),
    tagAlive: () => 0,
    tagSpawned: () => 0,
    tagArrived: () => 0,
    joined: () => 0,
    spotted,
  });
  const script = (tripsToLose?: number) => ({
    level: 1,
    player: [],
    enemy: [],
    alarm: { rise: 1, calm: 2, tripsToLose },
    steps: [{ title: 'Paso', hint: '', objective: { kind: 'survive' as const, seconds: 999 } }],
  });

  it('avisa cada vez que suena y pierde al llegar al tope', () => {
    const runner = new MissionRunner(script(2));
    runner.start();
    expect(runner.step(1, world(1))).toEqual([{ type: 'alarm', trips: 1 }]);
    expect(runner.step(1.5, world(1))).toEqual([]);
    expect(runner.step(2, world(1))).toEqual([{ type: 'lost', reason: 'alarm' }]);
  });

  it('sin tope solo avisa, y la credencial la frena', () => {
    const runner = new MissionRunner(script());
    runner.start();
    runner.disguise(10);
    expect(runner.disguised).toBe(true);
    expect(runner.step(5, world(3))).toEqual([]);
    expect(runner.step(6, world(3))).toEqual([{ type: 'alarm', trips: 1 }]);
    expect(runner.snapshot(world(0))?.alarm?.trips).toBe(1);
  });
});

describe('las puertas del ministerio', () => {
  const map = getMap('ministerio');
  const reaches = (closed: MissionAnchor[], from: MissionAnchor, to: MissionAnchor): boolean => {
    const layout = buildLayout(map, false);
    closed.forEach((at) => {
      const cell = resolveAnchor(at, map, layout);
      setBlocked(layout.nav, Math.floor(cell.col), Math.floor(cell.row), true);
    });
    const a = resolveAnchor(from, map, layout);
    const b = resolveAnchor(to, map, layout);
    const path = findPath(layout.nav, a, b);
    const end = path[path.length - 1];
    return !!end && Math.hypot(end.col - b.col, end.row - b.row) < 1.5;
  };

  it('cerradas, del jardín no se llega al despacho; abiertas, sí', () => {
    const esquina = { point: 'Esquina' };
    const despacho = { point: 'Despacho' };
    expect(reaches([...frontDoorCells, ...backDoorCells], esquina, despacho)).toBe(false);
    expect(reaches(backDoorCells, esquina, despacho)).toBe(true);
    expect(reaches(frontDoorCells, esquina, despacho)).toBe(true);
  });

  it('la salida de atrás queda afuera', () => {
    expect(reaches([...frontDoorCells, ...backDoorCells], { point: 'Salida de atrás' }, { point: 'Esquina' })).toBe(true);
  });
});
