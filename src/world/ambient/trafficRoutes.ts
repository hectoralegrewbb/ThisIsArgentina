import { isWalkable, type NavGrid } from '../../core/pathfinding';
import { groundAt, groundGrid } from '../../maps/ground';
import type { GridPoint, GroundKind, MapDef } from '../../maps/types';

/** Por dónde circulan los autos: una fila (o columna) de calle libre, en un solo sentido. */
export interface TrafficRoute {
  /** Celdas en el orden en que se recorren. */
  cells: GridPoint[];
  axis: 'col' | 'row';
  dir: 1 | -1;
  /** Carril del Metrobus: solo colectivos. */
  busOnly: boolean;
}

const roadKinds = new Set<GroundKind>(['lane', 'asphalt', 'metrobus']);
const minRun = 5;

/** Tramos seguidos de calle libre en una línea; los cortan los props y las bases. */
function runsAlong(cells: GridPoint[], ok: (cell: GridPoint) => boolean): GridPoint[][] {
  const runs: GridPoint[][] = [];
  let current: GridPoint[] = [];
  cells.forEach((cell) => {
    if (ok(cell)) current.push(cell);
    else {
      if (current.length) runs.push(current);
      current = [];
    }
  });
  if (current.length) runs.push(current);
  return runs.filter((run) => run.length >= minRun);
}

/**
 * Rutas de tránsito a partir de las zonas rectangulares de calle del mapa.
 * Cada fila de la calle es un carril; la mitad de los carriles va y la otra vuelve.
 * Los mapas de interior no tienen tránsito.
 */
export function trafficRoutes(map: MapDef, nav: NavGrid): TrafficRoute[] {
  if (map.indoor) return [];
  const grid = groundGrid(map);
  const routes: TrafficRoute[] = [];
  const seen = new Set<string>();
  map.ground.zones.forEach((zone) => {
    if (zone.shape !== 'rect' || !roadKinds.has(zone.kind)) return;
    const axis: TrafficRoute['axis'] = zone.w >= zone.d ? 'col' : 'row';
    const lanes = axis === 'col' ? zone.d : zone.w;
    const length = axis === 'col' ? zone.w : zone.d;
    for (let lane = 0; lane < lanes; lane += 1) {
      const dir: 1 | -1 = lane < lanes / 2 ? 1 : -1;
      const line: GridPoint[] = [];
      for (let k = 0; k < length; k += 1) {
        line.push(axis === 'col' ? { col: zone.col + k, row: zone.row + lane } : { col: zone.col + lane, row: zone.row + k });
      }
      const kindOf = (cell: GridPoint): GroundKind | undefined =>
        cell.col >= 0 && cell.row >= 0 && cell.col < map.cols && cell.row < map.rows ? groundAt(grid, map, cell.col, cell.row) : undefined;
      const kinds = line.map(kindOf);
      const busOnly = kinds.includes('metrobus') && !kinds.some((kind) => kind === 'lane' || kind === 'asphalt');
      const ok = (cell: GridPoint): boolean => {
        const kind = kindOf(cell);
        return kind !== undefined && roadKinds.has(kind) && isWalkable(nav, cell.col, cell.row);
      };
      runsAlong(line, ok).forEach((run) => {
        const key = `${axis}:${run[0].col},${run[0].row}:${run.length}`;
        if (seen.has(key)) return;
        seen.add(key);
        routes.push({ cells: dir === 1 ? run : [...run].reverse(), axis, dir, busOnly });
      });
    }
  });
  return routes;
}
