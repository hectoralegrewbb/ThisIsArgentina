import { enlargeMap } from './enlarge';
import { blockCells, groundGrid, impassableGround } from './ground';
import { baseFootprint, footprintCells, solidProps, type Footprint } from './layout';
import type { GridPoint, GroundKind, MapDef } from './types';
import type { Team } from '../core/gameState';

/**
 * Mapas para tres o cuatro bandos: el mismo mapa escrito en 24×24, jugado un 50% más grande,
 * con dos esquinas despejadas para las bases nuevas y banderas de más en la otra diagonal.
 */
export const crowdedScale = 1.5;

/** Casillas libres alrededor de cada base nueva. */
const baseMargin = 3;
/** Distancia mínima entre dos banderas. */
const pointGap = 5;
/** Ninguna bandera queda pegada a una base: se disputa, no se regala. */
const baseGap = 7;

/** Nombres de las banderas que se suman: esquinas de cualquier barrio. */
const extraNames = ['La parada del 60', 'Kiosco 24 horas', 'El bar de la esquina', 'Puesto de diarios', 'La feria del sábado', 'Garita del cuidacoches', 'La canchita', 'El galpón del sindicato'];

const expand = (f: Footprint, by: number): Footprint => ({ col: f.col - by, row: f.row - by, w: f.w + by * 2, d: f.d + by * 2 });

const inside = (f: Footprint, p: GridPoint): boolean => p.col >= f.col && p.col < f.col + f.w && p.row >= f.row && p.row < f.row + f.d;

const overlaps = (a: Footprint, b: Footprint): boolean => a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.d && b.row < a.row + a.d;

const center = (f: Footprint): GridPoint => ({ col: f.col + f.w / 2, row: f.row + f.d / 2 });

const gap = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

/** Suelo pisable para tapar la esquina despejada (el del mapa, salvo que sea agua). */
const floorOf = (map: MapDef): GroundKind => (impassableGround.has(map.ground.base) ? 'stone' : map.ground.base);

/** Casillas que no se pisan en el mapa ya despejado. */
function blockedCells(map: MapDef): Set<string> {
  const key = (p: GridPoint) => `${p.col},${p.row}`;
  const blocked = new Set<string>();
  [...map.coverTiles, ...map.decorativeProps.filter((prop) => solidProps.has(prop.kind)), ...blockCells(map.blocks)].forEach((p) => blocked.add(key(p)));
  groundGrid(map).forEach((kind, i) => {
    if (impassableGround.has(kind)) blocked.add(`${i % map.cols},${Math.floor(i / map.cols)}`);
  });
  return blocked;
}

/** La casilla libre más cercana a `p` (hasta 3 de distancia), o null. */
function freeNear(p: GridPoint, blocked: Set<string>, map: MapDef): GridPoint | null {
  for (let radius = 0; radius <= 3; radius += 1) {
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        const col = Math.round(p.col) + dc;
        const row = Math.round(p.row) + dr;
        if (col < 1 || row < 1 || col >= map.cols - 1 || row >= map.rows - 1 || blocked.has(`${col},${row}`)) continue;
        return { col, row };
      }
    }
  }
  return null;
}

/** Aleja del centro de una base la bandera que quedó encima, en línea hacia el centro del mapa. */
function awayFromBases(p: GridPoint, homes: GridPoint[], mid: GridPoint): GridPoint {
  const home = homes.find((h) => gap(h, p) < baseGap);
  if (!home) return p;
  const dx = mid.col - home.col;
  const dy = mid.row - home.row;
  const len = Math.hypot(dx, dy) || 1;
  return { col: Math.round(home.col + (dx / len) * baseGap), row: Math.round(home.row + (dy / len) * baseGap) };
}

export function crowdedMap(source: MapDef): MapDef {
  const map = enlargeMap(source, crowdedScale);
  const extra: Team[] = ['third', 'fourth'];
  const clearings = extra.map((team) => expand(baseFootprint(team, map), baseMargin));
  const cleared = (p: GridPoint) => clearings.some((area) => inside(area, p));

  const carved: MapDef = {
    ...map,
    coverTiles: map.coverTiles.filter((p) => !cleared(p)),
    decorativeProps: map.decorativeProps.filter((p) => !cleared(p)),
    blocks: map.blocks.filter((block) => !clearings.some((area) => overlaps(area, block))),
    ground: { ...map.ground, zones: [...map.ground.zones, ...clearings.map((area) => ({ kind: floorOf(map), shape: 'rect' as const, ...area }))] },
  };

  const blocked = blockedCells(carved);
  footprintCells({ col: map.objectiveTile.col - 1, row: map.objectiveTile.row - 1, w: 3, d: 2 }).forEach((p) => blocked.add(`${p.col},${p.row}`));
  const homes = (['player', 'enemy', 'third', 'fourth'] as Team[]).map((team) => center(baseFootprint(team, map)));
  const mid = { col: map.cols / 2, row: map.rows / 2 };
  const points: MapDef['strategicPoints'] = [];
  const place = (p: GridPoint, name: string) => {
    const spot = freeNear(awayFromBases(p, homes, mid), blocked, carved);
    if (!spot || points.some((other) => gap(other, spot) < pointGap - 1) || gap(spot, map.objectiveTile) < pointGap - 1) return;
    // Nada detrás de las bases: las banderas quedan entre ellas y el centro.
    if (gap(spot, mid) > gap(homes[0], mid)) return;
    points.push({ ...spot, name });
  };
  map.strategicPoints.forEach((p) => place(p, p.name));
  // La otra diagonal: cada bandera tiene su gemela para los bandos que llegan por los costados.
  const names = [...extraNames];
  const nextName = () => names.shift() ?? 'Esquina';
  map.strategicPoints.forEach((p) => place({ col: map.cols - 1 - p.row, row: map.rows - 1 - p.col }, nextName()));
  // Entre dos bases vecinas, una bandera en el medio del borde, un poco hacia adentro.
  const ring = [homes[0], homes[2], homes[1], homes[3]];
  ring.forEach((home, i) => {
    const next = ring[(i + 1) % ring.length];
    const edge = { col: (home.col + next.col) / 2, row: (home.row + next.row) / 2 };
    place({ col: edge.col + Math.sign(mid.col - edge.col) * 2, row: edge.row + Math.sign(mid.row - edge.row) * 2 }, nextName());
  });

  return { ...carved, strategicPoints: points };
}
