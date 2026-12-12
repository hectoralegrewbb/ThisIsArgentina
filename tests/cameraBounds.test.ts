import { describe, expect, it } from 'vitest';
import { approach, clampToMap, fitZoom, inertiaFactor, mapMargin } from '../src/world/cameraBounds';
import { gridToWorld, mapWorldBounds, worldToGrid } from '../src/world/isoMath';
import { zoomLevels } from '../src/world/zoomMath';

const projection = { toGrid: worldToGrid, toWorld: gridToWorld };

describe('cameraBounds', () => {
  it('deja quieto un punto dentro del mapa', () => {
    const center = gridToWorld(12, 12);
    const result = clampToMap(center.x, center.y, 24, 24, mapMargin, projection);
    expect(result).toEqual({ x: center.x, y: center.y, inside: true });
  });

  it('trae al borde del rombo un punto que se fue lejos', () => {
    const far = gridToWorld(60, -30);
    const result = clampToMap(far.x, far.y, 24, 24, mapMargin, projection);
    expect(result.inside).toBe(false);
    const grid = worldToGrid(result.x, result.y);
    expect(grid.col).toBeCloseTo(24 + mapMargin, 5);
    expect(grid.row).toBeCloseTo(-mapMargin, 5);
  });

  it('acerca de forma exponencial e independiente de los cuadros por segundo', () => {
    let at30 = 0;
    for (let i = 0; i < 30; i += 1) at30 = approach(at30, 1, 1 / 30, 0.1);
    let at144 = 0;
    for (let i = 0; i < 144; i += 1) at144 = approach(at144, 1, 1 / 144, 0.1);
    expect(at30).toBeCloseTo(at144, 6);
    expect(approach(0, 1, 0.1, 0.1)).toBeCloseTo(1 - Math.exp(-1), 6);
    expect(approach(3, 1, 0.5, 0)).toBe(1);
  });

  it('frena la inercia igual sin importar el paso', () => {
    expect(inertiaFactor(1 / 60)).toBeCloseTo(0.9, 6);
    expect(inertiaFactor(1 / 30)).toBeCloseTo(0.81, 6);
  });

  it('el zoom más lejano muestra el mapa entero si entra', () => {
    const map = mapWorldBounds(24, 24);
    expect(fitZoom(2560, 1440, map.width, map.height)).toBe(1);
    expect(fitZoom(1440, 900, map.width, map.height)).toBe(1 / 3);
    expect(fitZoom(360, 740, map.width, map.height)).toBe(zoomLevels[0]);
  });
});
