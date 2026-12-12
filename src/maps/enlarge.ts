import type { CityBlock, GridPoint, GroundZone, MapDef } from './types';

/**
 * Agranda un mapa escrito en 24×24 sin reescribirlo: corre cada cosa a su lugar proporcional y
 * estira calles, plazas y manzanas. El redondeo es el mismo en filas y columnas, así que el espejo
 * sobre la diagonal se mantiene, y es creciente, así que nada que estaba separado se pisa.
 */
export const mapScale = 1.2;

const at = (value: number, scale: number): number => Math.round(value * scale);

const point = <T extends GridPoint>(p: T, scale: number): T => ({ ...p, col: at(p.col, scale), row: at(p.row, scale) });

/** Un rectángulo escala por sus bordes: lo que se tocaba se sigue tocando. */
const span = (start: number, size: number, scale: number): [number, number] => {
  const from = at(start, scale);
  return [from, Math.max(1, at(start + size, scale) - from)];
};

const block = (b: CityBlock, scale: number): CityBlock => {
  const [col, w] = span(b.col, b.w, scale);
  const [row, d] = span(b.row, b.d, scale);
  return { ...b, col, row, w, d };
};

function zone(z: GroundZone, scale: number): GroundZone {
  switch (z.shape) {
    case 'rect': {
      const [col, w] = span(z.col, z.w, scale);
      const [row, d] = span(z.row, z.d, scale);
      return { ...z, col, row, w, d };
    }
    case 'circle':
      return { ...z, col: z.col * scale, row: z.row * scale, r: z.r * scale };
    case 'ring':
      return { ...z, col: z.col * scale, row: z.row * scale, r: z.r * scale, width: z.width * scale };
    default:
      return { ...z, offset: z.offset * scale, width: z.width * scale };
  }
}

export function enlargeMap(map: MapDef, scale = mapScale): MapDef {
  return {
    ...map,
    scale,
    cols: at(map.cols, scale),
    rows: at(map.rows, scale),
    spawnPoints: map.spawnPoints.map((p) => point(p, scale)),
    chokePoints: map.chokePoints.map((p) => point(p, scale)),
    coverTiles: map.coverTiles.map((p) => point(p, scale)),
    objectiveTile: point(map.objectiveTile, scale),
    strategicPoints: map.strategicPoints.map((p) => point(p, scale)),
    decorativeProps: map.decorativeProps.map((p) => point(p, scale)),
    ground: { ...map.ground, zones: map.ground.zones.map((z) => zone(z, scale)) },
    blocks: map.blocks.map((b) => block(b, scale)),
  };
}
