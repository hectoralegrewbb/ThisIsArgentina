import { baseStats } from '../src/units/types';
import { attackEveryByRole } from '../src/units/battleSim';
import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { efficiency, extraRatios } from '../src/units/balance';

const all = Object.values(factions);

describe('balance de las tropas nuevas (GDD §6.4)', () => {
  it('cada una rinde entre 0,6 y 1,5 veces el promedio de su rol', () => {
    const ratios = extraRatios(all);
    expect(ratios).toHaveLength(15);
    for (const { id, ratio } of ratios) {
      expect(ratio, id).toBeGreaterThanOrEqual(0.6);
      expect(ratio, id).toBeLessThanOrEqual(1.5);

    }
  });

  it('el blindaje cuenta como vida extra', () => {
    const plain = { id: 'x', name: 'x', role: 'melee' as const, hp: 100, dmg: 10, range: 1, speed: 1, cost: 50, buildTime: 8, passive: '' };
    expect(efficiency({ ...plain, id: 'grupoAntidisturbios' })).toBeGreaterThan(efficiency(plain));
  });

  it('los vehículos pegan más fuerte pero más lento, y en total un poco menos por segundo', () => {
    const before = 30 / 1.8;
    const now = baseStats.tank.dmg / attackEveryByRole.tank;
    expect(baseStats.tank.dmg).toBeGreaterThan(30);
    expect(attackEveryByRole.tank).toBeGreaterThanOrEqual(2.5);
    expect(now).toBeLessThan(before * 0.9);
    expect(now).toBeGreaterThan(before * 0.8);
  });
});
