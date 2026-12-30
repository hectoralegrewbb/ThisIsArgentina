import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { getBreakpoint, getHudLayout, getInputMode } from '../src/ui/layout';
import { loaderProgress } from '../src/ui/loaderCurve';
import { gridToWorld, minimapToNormalized, normalizedToMinimap, worldToGrid } from '../src/world/isoMath';

describe('breakpoints del GDD', () => {
  it.each([
    [360, 'xs'],
    [767, 'xs'],
    [768, 'md'],
    [1024, 'lg'],
    [1440, 'xl'],
    [1920, 'xl'],
  ])('%ipx → %s', (width, expected) => {
    expect(getBreakpoint(width)).toBe(expected);
  });

  it('detecta touch por puntero grueso', () => {
    expect(getInputMode((q) => q === '(pointer: coarse)')).toBe('touch');
    expect(getInputMode((q) => q === '(hover: hover)')).toBe('pointer');
  });
});

describe('reparto del HUD', () => {
  it.each([
    [360, 740, 'touch', 'tall'],
    [844, 390, 'touch', 'wide'],
    [820, 1180, 'touch', 'tall'],
    [1180, 820, 'touch', 'wide'],
    [800, 1100, 'pointer', 'tall'],
    [1024, 768, 'pointer', 'desk'],
    [1440, 900, 'pointer', 'desk'],
    [1440, 400, 'pointer', 'wide'],
  ] as const)('%i×%i con %s → %s', (width, height, input, expected) => {
    expect(getHudLayout(width, height, input)).toBe(expected);
  });
});

describe('isométrico', () => {
  it('ida y vuelta grilla ↔ mundo', () => {
    const world = gridToWorld(7, 3);
    const back = worldToGrid(world.x, world.y);
    expect(back.col).toBeCloseTo(7);
    expect(back.row).toBeCloseTo(3);
  });

  it('ida y vuelta minimapa', () => {
    const p = normalizedToMinimap(0.25, 0.75, 200, 100);
    const back = minimapToNormalized(p.x, p.y, 200, 100);
    expect(back.u).toBeCloseTo(0.25);
    expect(back.v).toBeCloseTo(0.75);
  });
});

describe('pantalla de carga', () => {
  it('el 70 % llega rápido y el 30 % restante va lento', () => {
    expect(loaderProgress(0)).toBe(0);
    expect(loaderProgress(2600 * 0.3)).toBeCloseTo(0.7);
    expect(loaderProgress(2600)).toBeCloseTo(1);
    expect(loaderProgress(9999)).toBeCloseTo(1);
  });
});

describe('rng', () => {
  it('es determinístico por semilla', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
