import { describe, expect, it } from 'vitest';
import { bodyPose, MotionClock, type PoseInput } from '../src/world/unitMotion';

const base: PoseInput = { role: 'melee', activity: 'idle', sinceChange: 5000, now: 0, phase: 0 };

function ysOver(input: Partial<PoseInput>, ms: number, step = 10): number[] {
  const ys: number[] = [];
  for (let now = 0; now < ms; now += step) ys.push(bodyPose({ ...base, ...input, now }).y);
  return ys;
}

describe('movimiento del cuerpo en saltitos de píxel', () => {
  it('solo devuelve píxeles enteros, sin estirar ni rotar', () => {
    const pose = bodyPose(base);
    expect(Object.keys(pose)).toEqual(['y']);
    for (const role of ['melee', 'ranged', 'tank'] as const) {
      for (const activity of ['idle', 'moving', 'attacking'] as const) {
        for (let since = 0; since < 600; since += 7) {
          const { y } = bodyPose({ ...base, role, activity, sinceChange: since, now: since * 3 });
          expect(Number.isInteger(y), `${role} ${activity} ${since}`).toBe(true);
        }
      }
    }
  });

  it('respira subiendo un píxel parte del ciclo', () => {
    const ys = new Set(ysOver({}, 1700));
    expect([...ys].sort()).toEqual([-1, 0]);
  });

  it('al caminar da saltitos de hasta dos píxeles', () => {
    const ys = ysOver({ activity: 'moving' }, 400);
    expect(Math.min(...ys)).toBe(-2);
    expect(Math.max(...ys)).toBe(0);
  });

  it('al arrancar se agacha un píxel y sale con un salto más alto', () => {
    expect(bodyPose({ ...base, activity: 'moving', sinceChange: 30 }).y).toBe(1);
    expect(bodyPose({ ...base, activity: 'moving', sinceChange: 120 }).y).toBe(-3);
  });

  it('al frenar cae un píxel, rebota uno y queda quieta', () => {
    expect(bodyPose({ ...base, sinceChange: 30, now: 850 }).y).toBe(1);
    expect(bodyPose({ ...base, sinceChange: 100, now: 850 }).y).toBe(-1);
    expect(bodyPose({ ...base, sinceChange: 600, now: 0 }).y).toBe(0);
  });

  it('los vehículos tiemblan de a un píxel y no saltan', () => {
    for (const activity of ['moving', 'idle'] as const) {
      ysOver({ role: 'tank', activity }, 900, 30).forEach((y) => expect([0, -1]).toContain(y));
    }
  });

  it('el reloj avisa solo cuando arranca a caminar', () => {
    const clock = new MotionClock(0);
    expect(clock.update('idle', 0)).toBe(false);
    expect(clock.update('moving', 1000)).toBe(true);
    expect(clock.restBefore).toBeGreaterThan(500);
    expect(clock.update('moving', 1100)).toBe(false);
    expect(clock.update('attacking', 1200)).toBe(false);
    expect(clock.since(1300)).toBe(100);
  });
});
