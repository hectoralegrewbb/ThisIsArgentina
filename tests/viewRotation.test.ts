import { afterEach, describe, expect, it } from 'vitest';
import { gridToWorld, worldToGrid } from '../src/world/isoMath';
import { cellFromView, normalizeQuarter, rotateDelta, rotatePoint, rotateRect, setViewRotation, unrotatePoint } from '../src/world/viewRotation';

const n = 24;

describe('giro de la vista', () => {
  afterEach(() => setViewRotation(0, n));

  it('normaliza los cuartos', () => {
    expect(normalizeQuarter(-1)).toBe(3);
    expect(normalizeQuarter(5)).toBe(1);
  });

  it('cuatro cuartos vuelven al principio y la inversa deshace el giro', () => {
    for (let q = 0; q < 4; q += 1) {
      const p = rotatePoint(3.5, 7.25, q, n);
      expect(unrotatePoint(p.col, p.row, q, n)).toEqual({ col: 3.5, row: 7.25 });
    }
    expect(rotatePoint(3, 7, 4, n)).toEqual({ col: 3, row: 7 });
  });

  it('gira sobre el centro del mapa', () => {
    expect(rotatePoint(n / 2, n / 2, 1, n)).toEqual({ col: n / 2, row: n / 2 });
    expect(rotatePoint(0, 0, 1, n)).toEqual({ col: n, row: 0 });
  });

  it('un rectángulo girado sigue siendo el mismo rectángulo con lados cambiados', () => {
    const rect = { col: 2, row: 5, w: 3, d: 1 };
    const turned = rotateRect(rect, 1, n);
    expect(turned).toEqual({ col: n - 6, row: 2, w: 1, d: 3 });
    expect(rotateRect(rect, 2, n)).toEqual({ col: n - 5, row: n - 6, w: 3, d: 1 });
  });

  it('el desplazamiento gira igual que los puntos', () => {
    const a = rotatePoint(4, 4, 1, n);
    const b = rotatePoint(5, 4, 1, n);
    const d = rotateDelta(1, 0, 1);
    expect(d.col + 0).toBe(b.col - a.col);
    expect(d.row).toBe(b.row - a.row);
  });

  it('cada casilla de la vista sale de una sola casilla del mapa', () => {
    for (let q = 0; q < 4; q += 1) {
      const seen = new Set<string>();
      for (let row = 0; row < n; row += 1) {
        for (let col = 0; col < n; col += 1) {
          const cell = cellFromView(col, row, q, n);
          expect(cell.col).toBeGreaterThanOrEqual(0);
          expect(cell.row).toBeLessThan(n);
          seen.add(`${cell.col},${cell.row}`);
        }
      }
      expect(seen.size).toBe(n * n);
    }
  });

  it('proyectar y desproyectar da la misma casilla en cualquier giro', () => {
    for (let q = 0; q < 4; q += 1) {
      setViewRotation(q, n);
      const world = gridToWorld(6.5, 17.25);
      const back = worldToGrid(world.x, world.y);
      expect(back.col).toBeCloseTo(6.5, 6);
      expect(back.row).toBeCloseTo(17.25, 6);
    }
  });
});
