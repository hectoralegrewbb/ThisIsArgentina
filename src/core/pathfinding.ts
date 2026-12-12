import type { GridPoint } from '../maps/types';

/** Grilla de navegación: 1 = bloqueado. Las unidades viven en coordenadas continuas de grilla. */
export interface NavGrid {
  cols: number;
  rows: number;
  blocked: Uint8Array;
}

const sqrt2 = Math.SQRT2;
const neighbours: Array<[number, number, number]> = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, sqrt2], [1, -1, sqrt2], [-1, 1, sqrt2], [-1, -1, sqrt2],
];

export function createNavGrid(cols: number, rows: number, blockedCells: GridPoint[] = []): NavGrid {
  const grid: NavGrid = { cols, rows, blocked: new Uint8Array(cols * rows) };
  blockedCells.forEach((cell) => setBlocked(grid, cell.col, cell.row));
  return grid;
}

export function setBlocked(grid: NavGrid, col: number, row: number, blocked = true): void {
  if (inBounds(grid, col, row)) grid.blocked[row * grid.cols + col] = blocked ? 1 : 0;
}

export const inBounds = (grid: NavGrid, col: number, row: number): boolean => col >= 0 && row >= 0 && col < grid.cols && row < grid.rows;

export function isWalkable(grid: NavGrid, col: number, row: number): boolean {
  return inBounds(grid, col, row) && grid.blocked[row * grid.cols + col] === 0;
}

/** ¿Se puede estar en esta posición continua? */
export const isWalkablePoint = (grid: NavGrid, p: GridPoint): boolean => isWalkable(grid, Math.floor(p.col), Math.floor(p.row));

/** Celda libre más cercana (búsqueda en anillos), para destinos que caen sobre un obstáculo. */
export function nearestWalkable(grid: NavGrid, p: GridPoint): GridPoint {
  const col = Math.floor(p.col);
  const row = Math.floor(p.row);
  if (isWalkable(grid, col, row)) return p;
  for (let radius = 1; radius < Math.max(grid.cols, grid.rows); radius += 1) {
    let best: GridPoint | null = null;
    let bestDistance = Infinity;
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius || !isWalkable(grid, col + dc, row + dr)) continue;
        const candidate = { col: col + dc + 0.5, row: row + dr + 0.5 };
        const distance = Math.hypot(candidate.col - p.col, candidate.row - p.row);
        if (distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
      }
    }
    if (best) return best;
  }
  return p;
}

/** Línea de visión muestreada: sirve para suavizar caminos y que no zigzagueen. */
export function hasLineOfSight(grid: NavGrid, a: GridPoint, b: GridPoint): boolean {
  const distance = Math.hypot(b.col - a.col, b.row - a.row);
  const steps = Math.ceil(distance / 0.2);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (!isWalkablePoint(grid, { col: a.col + (b.col - a.col) * t, row: a.row + (b.row - a.row) * t })) return false;
  }
  return true;
}

/**
 * A* de 8 direcciones sin cortar esquinas. Devuelve waypoints continuos (sin el origen),
 * ya suavizados por línea de visión; termina exactamente en el destino pedido.
 */
export function findPath(grid: NavGrid, from: GridPoint, to: GridPoint): GridPoint[] {
  const goal = nearestWalkable(grid, to);
  if (hasLineOfSight(grid, from, goal)) return [goal];
  const start = nearestWalkable(grid, from);
  const sc = Math.floor(start.col);
  const sr = Math.floor(start.row);
  const gc = Math.floor(goal.col);
  const gr = Math.floor(goal.row);
  const size = grid.cols * grid.rows;
  const g = new Float64Array(size).fill(Infinity);
  const parent = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const open: Array<{ index: number; f: number }> = [];
  const heuristic = (c: number, r: number): number => {
    const dx = Math.abs(c - gc);
    const dy = Math.abs(r - gr);
    return Math.max(dx, dy) + (sqrt2 - 1) * Math.min(dx, dy);
  };
  const startIndex = sr * grid.cols + sc;
  g[startIndex] = 0;
  open.push({ index: startIndex, f: heuristic(sc, sr) });

  while (open.length) {
    let bestAt = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i].f < open[bestAt].f) bestAt = i;
    const { index } = open.splice(bestAt, 1)[0];
    if (closed[index]) continue;
    closed[index] = 1;
    const c = index % grid.cols;
    const r = Math.floor(index / grid.cols);
    if (c === gc && r === gr) return smooth(grid, from, rebuild(grid, parent, index), goal);
    for (const [dc, dr, cost] of neighbours) {
      const nc = c + dc;
      const nr = r + dr;
      if (!isWalkable(grid, nc, nr)) continue;
      if (dc !== 0 && dr !== 0 && (!isWalkable(grid, c + dc, r) || !isWalkable(grid, c, r + dr))) continue;
      const next = nr * grid.cols + nc;
      const tentative = g[index] + cost;
      if (tentative >= g[next]) continue;
      g[next] = tentative;
      parent[next] = index;
      open.push({ index: next, f: tentative + heuristic(nc, nr) });
    }
  }
  return [];
}

function rebuild(grid: NavGrid, parent: Int32Array, end: number): GridPoint[] {
  const cells: GridPoint[] = [];
  for (let index = end; index !== -1; index = parent[index]) {
    cells.unshift({ col: (index % grid.cols) + 0.5, row: Math.floor(index / grid.cols) + 0.5 });
  }
  return cells;
}

function smooth(grid: NavGrid, from: GridPoint, cells: GridPoint[], goal: GridPoint): GridPoint[] {
  const points = [...cells.slice(1, -1), goal];
  const result: GridPoint[] = [];
  let anchor = from;
  let i = 0;
  while (i < points.length) {
    let furthest = i;
    for (let j = points.length - 1; j > i; j -= 1) {
      if (hasLineOfSight(grid, anchor, points[j])) {
        furthest = j;
        break;
      }
    }
    result.push(points[furthest]);
    anchor = points[furthest];
    i = furthest + 1;
  }
  return result;
}
