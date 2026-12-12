import type { Team } from '../core/gameState';
import { isWalkable, type NavGrid } from '../core/pathfinding';
import { footprintCells, type Footprint } from '../maps/layout';
import type { GridPoint } from '../maps/types';

/** Reglas para elegir dónde levantar un edificio (jugador e IA usan las mismas). */
export const placementRules = {
  /** Casillas desde el centro del Centro de Mando. */
  baseRadius: 6.5,
  /** Casillas desde otro edificio propio (deja "estirar" la base). */
  structureRadius: 3.5,
  /** Lugar libre alrededor de puntos estratégicos y la Casa Rosada. */
  keepClear: 1.6,
} as const;

export type PlacementProblem = 'blocked' | 'far' | 'limit' | 'crowded' | null;

export interface PlacementWorld {
  nav: NavGrid;
  team: Team;
  /** Centro del Centro de Mando del bando. */
  base: GridPoint;
  /** Centros de los edificios propios (en obra o terminados). */
  structures: GridPoint[];
  /** Cuántos edificios más puede levantar. */
  left: number;
  /** Lugares que no se tapan (puntos estratégicos). */
  keepClear: GridPoint[];
}

const center = (f: Footprint): GridPoint => ({ col: f.col + f.w / 2, row: f.row + f.d / 2 });
const gap = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/** Huella de 1×1 en la casilla que contiene el punto. */
export const footprintAt = (point: GridPoint, size = 1): Footprint => ({ col: Math.floor(point.col), row: Math.floor(point.row), w: size, d: size });

/** Por qué no se puede construir ahí (null = se puede). */
export function placementProblem(world: PlacementWorld, footprint: Footprint): PlacementProblem {
  if (world.left <= 0) return 'limit';
  if (footprintCells(footprint).some((cell) => !isWalkable(world.nav, cell.col, cell.row))) return 'blocked';
  const middle = center(footprint);
  if (world.keepClear.some((point) => gap(point, middle) < placementRules.keepClear)) return 'crowded';
  const nearBase = gap(world.base, middle) <= placementRules.baseRadius;
  const nearOwn = world.structures.some((own) => gap(own, middle) <= placementRules.structureRadius);
  return nearBase || nearOwn ? null : 'far';
}

export const problemText: Record<Exclude<PlacementProblem, null>, string> = {
  blocked: 'Ahí no entra: está ocupado',
  far: 'Muy lejos: construí cerca de tu base',
  limit: 'Llegaste al máximo de edificios',
  crowded: 'Dejá libre el punto estratégico',
};

/** Casillas válidas del mapa (para dibujar la zona construible). */
export function validCells(world: PlacementWorld): GridPoint[] {
  const cells: GridPoint[] = [];
  for (let row = 0; row < world.nav.rows; row += 1)
    for (let col = 0; col < world.nav.cols; col += 1) if (!placementProblem(world, { col, row, w: 1, d: 1 })) cells.push({ col, row });
  return cells;
}

/**
 * Lugar para la IA: primero los lotes preferidos del mapa; si están tomados,
 * la casilla válida más cercana a su base que no tape la salida.
 */
export function pickSpot(world: PlacementWorld, preferred: Footprint[], exit: GridPoint): Footprint | null {
  const ok = preferred.find((f) => !placementProblem(world, f));
  if (ok) return ok;
  const cells = validCells(world)
    .filter((cell) => gap({ col: cell.col + 0.5, row: cell.row + 0.5 }, exit) > 1.5)
    .sort((a, b) => gap(a, world.base) - gap(b, world.base));
  return cells[0] ? { ...cells[0], w: 1, d: 1 } : null;
}
