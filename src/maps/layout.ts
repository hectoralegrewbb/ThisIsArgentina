import type { Team } from '../core/gameState';
import { createNavGrid, type NavGrid } from '../core/pathfinding';
import type { GridPoint, MapDef } from './types';

/**
 * Lo que ocupa lugar en un mapa: bases, Casa Rosada, cobertura y props sólidos.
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
}

const solidProps = new Set(['tree', 'monument']);

/** Base de 2×2 que termina en (col,row); el rival queda en espejo sobre la diagonal. */
export function baseFootprint(team: Team, map: MapDef): Footprint {
  const player = { col: 3, row: map.rows - 6, w: 2, d: 2 };
  return team === 'player' ? player : { col: map.cols - 6, row: 3, w: 2, d: 2 };
}

export const footprintCells = (f: Footprint): GridPoint[] => {
  const cells: GridPoint[] = [];
  for (let row = f.row; row < f.row + f.d; row += 1) for (let col = f.col; col < f.col + f.w; col += 1) cells.push({ col, row });
  return cells;
};

export function buildLayout(map: MapDef): MapLayout {
  const bases = { player: baseFootprint('player', map), enemy: baseFootprint('enemy', map) };
  const casaRosada = { col: map.objectiveTile.col - 1, row: map.objectiveTile.row - 1, w: 3, d: 2 };
  const blocked = [
    ...footprintCells(bases.player),
    ...footprintCells(bases.enemy),
    ...footprintCells(casaRosada),
    ...map.coverTiles,
    ...map.decorativeProps.filter((prop) => solidProps.has(prop.kind)),
  ];
  return {
    nav: createNavGrid(map.cols, map.rows, blocked),
    bases,
    rally: {
      player: { col: bases.player.col + 3.5, row: bases.player.row - 1 },
      enemy: { col: bases.enemy.col - 1, row: bases.enemy.row + 3.5 },
    },
    casaRosada,
  };
}
