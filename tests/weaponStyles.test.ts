import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { statusIcons, weaponTextures } from '../src/world/pixel/weaponArt';
import { shotFor, weaponKits } from '../src/world/weaponStyles';
import { drawVehicleStrip, unitFrameNames, vehicleFrame } from '../src/world/pixel/unitArt';

describe('armas por facción', () => {
  it('cada facción tiene su gesto y disparos propios', () => {
    Object.keys(factions).forEach((id) => {
      const kit = weaponKits[id as keyof typeof weaponKits];
      expect(kit).toBeDefined();
      expect(kit.ranged.burst).toBeGreaterThan(0);
      expect(kit.tank.burst).toBeGreaterThan(0);
    });
  });

  it('los vehículos no disparan lo mismo', () => {
    const shots = Object.values(weaponKits).map((kit) => `${kit.tank.path}:${kit.tank.texture}:${kit.tank.impact}`);
    expect(new Set(shots).size).toBe(shots.length);
  });

  it('cuerpo a cuerpo y edificios no tienen disparo', () => {
    expect(shotFor('derecha', 'melee')).toBeNull();
    expect(shotFor('derecha', 'tank')?.impact).toBe('boom');
  });

  it('las texturas de proyectiles e íconos se dibujan', () => {
    Object.values({ ...weaponTextures, ...statusIcons }).forEach((draw) => {
      const pc = draw();
      expect(pc.data.some((value, i) => i % 4 === 3 && value > 0)).toBe(true);
    });
  });

  it('el vehículo tiene tres frames de ataque', () => {
    const strip = drawVehicleStrip('k', { primary: 0x74acdf, secondary: 0xffffff, accent: 0xf6b40e });
    expect(strip.width).toBe(vehicleFrame.width * unitFrameNames.length);
    expect(unitFrameNames.filter((name) => name.startsWith('attack'))).toHaveLength(3);
  });
});
