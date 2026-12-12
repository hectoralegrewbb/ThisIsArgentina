import type { CityBlock, GridPoint, GroundKind, GroundZone, MapDef, PropKind } from './types';

/** Suelos que no se pueden pisar. */
export const impassableGround = new Set<GroundKind>(['water']);

const inZone = (zone: GroundZone, col: number, row: number): boolean => {
  const c = col + 0.5;
  const r = row + 0.5;
  switch (zone.shape) {
    case 'rect':
      return col >= zone.col && col < zone.col + zone.w && row >= zone.row && row < zone.row + zone.d;
    case 'circle':
      return Math.hypot(c - zone.col, r - zone.row) <= zone.r;
    case 'ring': {
      const dist = Math.hypot(c - zone.col, r - zone.row);
      return dist <= zone.r && dist > zone.r - zone.width;
    }
    case 'band': {
      const value = zone.axis === 'main' ? col - row : col + row;
      return Math.abs(value - zone.offset) <= zone.width / 2;
    }
    default:
      return false;
  }
};

/** Tipo de suelo de cada casilla (fila por fila). */
export function groundGrid(map: MapDef): GroundKind[] {
  const cells: GroundKind[] = [];
  for (let row = 0; row < map.rows; row += 1) {
    for (let col = 0; col < map.cols; col += 1) {
      let kind = map.ground.base;
      for (const zone of map.ground.zones) if (inZone(zone, col, row)) kind = zone.kind;
      cells.push(kind);
    }
  }
  return cells;
}

export const groundAt = (grid: GroundKind[], map: MapDef, col: number, row: number): GroundKind => grid[row * map.cols + col];

/** Casillas que pisan las manzanas. */
export const blockCells = (blocks: CityBlock[]): GridPoint[] =>
  blocks.flatMap((block) => {
    const cells: GridPoint[] = [];
    for (let row = block.row; row < block.row + block.d; row += 1) for (let col = block.col; col < block.col + block.w; col += 1) cells.push({ col, row });
    return cells;
  });

// ── Ayudas para escribir mapas parejos ─────────────────────────────
// Las bases quedan en espejo sobre la diagonal col=row (izquierda y derecha en pantalla),
// así que todo lo que importa para el juego se refleja igual para los dos bandos.

const swap = <T extends GridPoint>(p: T): T => ({ ...p, col: p.row, row: p.col });

/** Duplica puntos en espejo (sin repetir los que caen sobre la diagonal). */
export function mirrorPoints<T extends GridPoint>(points: T[]): T[] {
  const out = [...points];
  for (const p of points) if (p.col !== p.row && !out.some((q) => q.col === p.row && q.row === p.col)) out.push(swap(p));
  return out;
}

/** Igual que mirrorPoints para manzanas de w×d (el espejo cambia ancho por fondo). */
export const mirrorBlocks = (blocks: CityBlock[]): CityBlock[] => [...blocks, ...blocks.map((b) => ({ ...b, col: b.row, row: b.col, w: b.d, d: b.w }))];

/** Zonas en espejo: los rects y círculos se duplican; las bandas `anti` ya son simétricas. */
export function mirrorZones(zones: GroundZone[]): GroundZone[] {
  const out: GroundZone[] = [];
  for (const zone of zones) {
    out.push(zone);
    if (zone.shape === 'rect') out.push({ ...zone, col: zone.row, row: zone.col, w: zone.d, d: zone.w });
    else if (zone.shape === 'circle' || zone.shape === 'ring') {
      if (zone.col !== zone.row) out.push({ ...zone, col: zone.row, row: zone.col });
    } else if (zone.axis === 'main' && zone.offset !== 0) out.push({ ...zone, offset: -zone.offset });
  }
  return out;
}

export const props = (kind: PropKind, cells: Array<[number, number]>): Array<GridPoint & { kind: PropKind }> => cells.map(([col, row]) => ({ col, row, kind }));
