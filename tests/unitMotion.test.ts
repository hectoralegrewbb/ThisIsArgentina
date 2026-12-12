import { describe, expect, it } from 'vitest';
import { bodyPose, MotionClock } from '../src/world/unitMotion';

const base = { role: 'melee' as const, activity: 'idle' as const, sinceChange: 5000, now: 0, phase: 0, facing: 1 as const };

describe('movimiento del cuerpo', () => {
  it('respira quieta sin moverse de lugar y con cambios chicos', () => {
    for (let now = 0; now < 2000; now += 50) {
      const pose = bodyPose({ ...base, now });
      expect(pose.y).toBe(0);
      expect(Math.abs(pose.scaleY - 1)).toBeLessThan(0.03);
      expect(pose.angle).toBe(0);
    }
  });

  it('al caminar rebota en píxeles enteros y se inclina hacia donde mira', () => {
    const ys = new Set<number>();
    for (let now = 0; now < 400; now += 10) ys.add(bodyPose({ ...base, activity: 'moving', now }).y);
    ys.forEach((y) => expect(Number.isInteger(y)).toBe(true));
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(bodyPose({ ...base, activity: 'moving', facing: -1 }).angle).toBeLessThan(0);
  });

  it('al arrancar se agacha y al frenar tambalea hasta quedar quieta', () => {
    expect(bodyPose({ ...base, activity: 'moving', sinceChange: 40, now: 0 }).scaleY).toBeLessThan(0.95);
    expect(Math.abs(bodyPose({ ...base, sinceChange: 10, now: 0 }).scaleY - 1)).toBeGreaterThan(0.05);
    expect(Math.abs(bodyPose({ ...base, sinceChange: 600, now: 0 }).scaleY - 1)).toBeLessThan(0.001);
  });

  it('los vehículos tiemblan de a medio o un píxel y no se agachan', () => {
    for (let now = 0; now < 600; now += 30) {
      const pose = bodyPose({ ...base, role: 'tank', activity: 'moving', now });
      expect([0, -1]).toContain(pose.y);
      expect(Math.abs(pose.scaleY - 1)).toBeLessThan(0.05);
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
