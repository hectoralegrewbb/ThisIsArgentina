import { describe, expect, it } from 'vitest';
import { clampZoom, maxZoom, minZoom, nearestZoomLevel, scrollToKeep, settleZoomAfterPinch, worldAt, zoomLevels } from '../src/world/zoomMath';

describe('zoomMath', () => {
  it('los niveles son múltiplos de 1/3 para que el pixel art caiga en píxeles enteros', () => {
    zoomLevels.forEach((level) => expect(Math.abs(level * 3 - Math.round(level * 3))).toBeLessThan(1e-9));
    expect(minZoom).toBeLessThan(2 / 3);
    expect(maxZoom).toBeGreaterThan(2);
  });

  it('un pinch chico avanza un nivel en la dirección del gesto', () => {
    expect(settleZoomAfterPinch(1, 1.08)).toBeCloseTo(4 / 3);
    expect(settleZoomAfterPinch(1, 0.93)).toBeCloseTo(2 / 3);
    expect(settleZoomAfterPinch(2 / 3, 0.62)).toBeCloseTo(1 / 3);
  });

  it('un temblor de dedos no cambia el zoom', () => {
    expect(settleZoomAfterPinch(1, 1.02)).toBe(1);
    expect(settleZoomAfterPinch(1, 0.98)).toBe(1);
  });

  it('un pinch largo cae en el nivel más cercano', () => {
    expect(settleZoomAfterPinch(2 / 3, 1.9)).toBeCloseTo(2);
    expect(settleZoomAfterPinch(2, 0.7)).toBeCloseTo(2 / 3);
  });

  it('no se pasa de los topes', () => {
    expect(settleZoomAfterPinch(maxZoom, maxZoom * 1.5)).toBe(maxZoom);
    expect(settleZoomAfterPinch(minZoom, minZoom * 0.5)).toBe(minZoom);
    expect(clampZoom(10)).toBe(maxZoom);
    expect(clampZoom(0)).toBe(minZoom);
    expect(nearestZoomLevel(1.1)).toBe(1);
  });

  it('el punto del mapa entre los dedos queda debajo de ellos al cambiar el zoom', () => {
    const size = 400;
    const world = worldAt(100, 300, size, 1);
    const scroll = scrollToKeep(world, 300, size, 2);
    expect(worldAt(scroll, 300, size, 2)).toBeCloseTo(world);
    // y si los dedos se mueven, el mismo punto los acompaña
    const moved = scrollToKeep(world, 250, size, 2);
    expect(worldAt(moved, 250, size, 2)).toBeCloseTo(world);
  });
});
