import { describe, expect, it } from 'vitest';
import { createNavGrid, findPath, hasLineOfSight, isWalkablePoint, nearestWalkable } from '../src/core/pathfinding';

describe('pathfinding', () => {
  it('va directo cuando no hay obstáculos', () => {
    const grid = createNavGrid(10, 10);
    expect(findPath(grid, { col: 1.5, row: 1.5 }, { col: 8.5, row: 8.5 })).toEqual([{ col: 8.5, row: 8.5 }]);
  });

  it('rodea una pared sin atravesarla', () => {
    const wall = Array.from({ length: 8 }, (_, row) => ({ col: 5, row }));
    const grid = createNavGrid(10, 10, wall);
    const from = { col: 1.5, row: 1.5 };
    const path = findPath(grid, from, { col: 8.5, row: 1.5 });
    expect(path.length).toBeGreaterThan(1);
    let previous = from;
    for (const point of path) {
      expect(isWalkablePoint(grid, point)).toBe(true);
      expect(hasLineOfSight(grid, previous, point)).toBe(true);
      previous = point;
    }
    expect(path.at(-1)).toEqual({ col: 8.5, row: 1.5 });
  });

  it('si el destino está bloqueado usa la celda libre más cercana', () => {
    const grid = createNavGrid(6, 6, [{ col: 3, row: 3 }]);
    const spot = nearestWalkable(grid, { col: 3.5, row: 3.5 });
    expect(isWalkablePoint(grid, spot)).toBe(true);
  });

  it('devuelve vacío si no hay forma de llegar', () => {
    const ring = [
      { col: 4, row: 4 }, { col: 5, row: 4 }, { col: 6, row: 4 }, { col: 4, row: 5 },
      { col: 6, row: 5 }, { col: 4, row: 6 }, { col: 5, row: 6 }, { col: 6, row: 6 },
    ];
    const grid = createNavGrid(10, 10, ring);
    expect(findPath(grid, { col: 1.5, row: 1.5 }, { col: 5.5, row: 5.5 })).toEqual([]);
  });
});
