import type { Team } from '../core/gameState';
import { createNavGrid, type NavGrid } from '../core/pathfinding';
import { blockCells, groundGrid, impassableGround } from './ground';
import type { GridPoint, MapDef, PropKind } from './types';

/**
 * Lo que ocupa lugar en un mapa: bases, objetivo, cobertura, manzanas, agua y props sólidos.
 * Vive separado del render para poder testear la navegación sin Phaser.
 */
export interface Footprint {
  col: number;
  row: number;
  w: number;
  d: number;
}

export interface MapLayout {
  nav: NavGrid;
  bases: Record<Team, Footprint>;
  /** Punto de reunión frente a cada base (orden "Volver a base"). */
  rally: Record<Team, GridPoint>;
  casaRosada: Footprint;
  /** Lotes de 1×1 junto a cada base para el edificio de facción (en orden de preferencia). */
  buildSlots: Record<Team, Footprint[]>;
}

/** Lugar proporcional de una casilla pensada para el mapa original (antes de agrandarlo). */
const designed = (map: MapDef) => {
  const scale = map.scale ?? 1;
  const side = Math.round(map.rows / scale);
  return (col: number, fromBottom: number): { col: number; row: number } => ({
    col: Math.round(col * scale),
    row: Math.round((side - fromBottom) * scale),
  });
};

/** Lotes del jugador; los del rival quedan en espejo sobre la diagonal como las bases. */
const playerBuildSlots = (map: MapDef): Footprint[] => {
  const cell = designed(map);
  return [cell(1, 5), cell(4, 3), cell(1, 8)].map((spot) => ({ ...spot, w: 1, d: 1 }));
};

/** Props que frenan el paso; bancos, faroles, mástiles y demás se atraviesan. */
export const solidProps = new Set<PropKind>(['tree', 'monument', 'piramide', 'statue', 'palm', 'fountain', 'bus', 'taxi', 'column', 'desk', 'kiosk']);

/** Casillas de agua y otros suelos que no se pisan. */
const groundBlocked = (map: MapDef): GridPoint[] => {
  const grid = groundGrid(map);
  const cells: GridPoint[] = [];
  grid.forEach((kind, i) => {
    if (impassableGround.has(kind)) cells.push({ col: i % map.cols, row: Math.floor(i / map.cols) });
  });
  return cells;
};

/** Base de 2×2 que termina en (col,row); el rival queda en espejo sobre la diagonal. */
export function baseFootprint(team: Team, map: MapDef): Footprint {
  const player = { ...designed(map)(3, 6), w: 2, d: 2 };
  return team === 'player' ? player : { col: player.row, row: player.col, w: 2, d: 2 };
}

export const footprintCells = (f: Footprint): GridPoint[] => {
  const cells: GridPoint[] = [];
  for (let row = f.row; row < f.row + f.d; row += 1) for (let col = f.col; col < f.col + f.w; col += 1) cells.push({ col, row });
  return cells;
};

/**
 * Grilla de paso y lugares fijos del mapa. Las misiones del modo historia no tienen bases:
 * con `withBases` en false esos lotes quedan libres para caminar.
 */
export function buildLayout(map: MapDef, withBases = true): MapLayout {
  const bases = { player: baseFootprint('player', map), enemy: baseFootprint('enemy', map) };
  const casaRosada = { col: map.objectiveTile.col - 1, row: map.objectiveTile.row - 1, w: 3, d: 2 };
  const blocked = [
    ...(withBases ? [...footprintCells(bases.player), ...footprintCells(bases.enemy)] : []),
    ...footprintCells(casaRosada),
    ...map.coverTiles,
    ...map.decorativeProps.filter((prop) => solidProps.has(prop.kind)),
    ...blockCells(map.blocks),
    ...groundBlocked(map),
  ];
  return {
    nav: createNavGrid(map.cols, map.rows, blocked),
    bases,
    rally: {
      player: { col: bases.player.col + 3.5, row: bases.player.row - 1 },
      enemy: { col: bases.enemy.col - 1, row: bases.enemy.row + 3.5 },
    },
    casaRosada,
    buildSlots: {
      player: playerBuildSlots(map),
      enemy: playerBuildSlots(map).map((slot) => ({ ...slot, col: slot.row, row: slot.col })),
    },
  };
}
