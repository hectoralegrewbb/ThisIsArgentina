import { describe, expect, it } from 'vitest';
import { orbitOffset, turnEase, turnZoomDip } from '../src/world/orbitMath';

const iso = (dc: number, dr: number) => ({ x: (dc - dr) * 48, y: (dc + dr) * 24 });

describe('giro tipo diorama', () => {
  it('un cuarto de vuelta lleva cada casilla a donde la dibuja la vista girada', () => {
    for (const [dc, dr] of [[1, 0], [0, 1], [3, -2], [-4, 5]]) {
      const before = iso(dc, dr);
      // La vista girada +1 lleva (col, fila) a (−fila, col) relativo al centro.
      const after = iso(-dr, dc);
      const p = orbitOffset(before.x, before.y, Math.PI / 2);
      expect(p.x).toBeCloseTo(after.x, 6);
      expect(p.y).toBeCloseTo(after.y, 6);
    }
  });

  it('el piso conserva su forma: dos medios giros dan lo mismo que uno entero', () => {
    const a = orbitOffset(30, 12, Math.PI / 4);
    const twice = orbitOffset(a.x, a.y, Math.PI / 4);
    const once = orbitOffset(30, 12, Math.PI / 2);
    expect(twice.x).toBeCloseTo(once.x, 6);
    expect(twice.y).toBeCloseTo(once.y, 6);
  });

  it('la curva arranca en 0, pasa por la mitad en el medio y termina en 1', () => {
    expect(turnEase(0)).toBeCloseTo(0, 6);
    expect(turnEase(0.5)).toBeCloseTo(0.5, 6);
    expect(turnEase(1)).toBeCloseTo(1, 6);
    expect(turnEase(0.1)).toBeLessThan(0.02);
    expect(Math.max(...[0.8, 0.85, 0.9].map((k) => turnEase(k)))).toBeGreaterThan(1);
  });

  it('la cámara se aleja apenas en el medio y vuelve al zoom original', () => {
    expect(turnZoomDip(0)).toBe(1);
    expect(turnZoomDip(1)).toBeCloseTo(1, 6);
    expect(turnZoomDip(0.5)).toBeCloseTo(0.93, 6);
  });
});
