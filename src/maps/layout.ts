import type { Team } from '../core/gameState';
import { perTeam } from '../core/teams';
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
  /** Bandos con base en este mapa (los demás lugares de bases quedan libres). */
  seats: readonly Team[];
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

/**
 * Base de 2×2 de cada asiento. El jugador abajo a la izquierda y el rival en espejo sobre la
 * diagonal; en los modos de varios bandos, 'third' arriba a la izquierda y 'fourth' abajo a la derecha.
 */
export function baseFootprint(team: Team, map: MapDef): Footprint {
  const player = { ...designed(map)(3, 6), w: 2, d: 2 };
  const corner: Record<Team, { col: number; row: number }> = {
    player,
    enemy: { col: player.row, row: player.col },
    third: { col: player.col, row: player.col },
    fourth: { col: player.row, row: player.row },
  };
  return { ...corner[team], w: 2, d: 2 };
}

/** Lotes para edificios de cada asiento: los del jugador, reflejados hacia la esquina de cada base. */
function buildSlotsFor(team: Team, map: MapDef): Footprint[] {
  const player = baseFootprint('player', map);
  const base = baseFootprint(team, map);
  const flipCol = (col: number) => base.col + (player.col + 1 - col);
  const flipRow = (row: number) => base.row + (player.row + 1 - row);
  return playerBuildSlots(map).map((slot) => {
    switch (team) {
      case 'enemy':
        return { ...slot, col: slot.row, row: slot.col };
      case 'third':
        return { ...slot, row: flipRow(slot.row) };
      case 'fourth':
        return { ...slot, col: flipCol(slot.col) };
      default:
        return slot;
    }
  });
}

/** Punto de reunión: frente a la base, mirando al centro del mapa. */
function rallyFor(team: Team, base: Footprint): GridPoint {
  switch (team) {
    case 'player':
      return { col: base.col + 3.5, row: base.row - 1 };
    case 'enemy':
      return { col: base.col - 1, row: base.row + 3.5 };
    case 'third':
      return { col: base.col + 3, row: base.row + 3 };
    default:
      return { col: base.col - 1, row: base.row - 1 };
  }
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
export function buildLayout(map: MapDef, withBases = true, seats: readonly Team[] = ['player', 'enemy']): MapLayout {
  const bases = perTeam((team) => baseFootprint(team, map));
  const casaRosada = { col: map.objectiveTile.col - 1, row: map.objectiveTile.row - 1, w: 3, d: 2 };
  const blocked = [
    ...(withBases ? seats.flatMap((team) => footprintCells(bases[team])) : []),
    ...footprintCells(casaRosada),
    ...map.coverTiles,
    ...map.decorativeProps.filter((prop) => solidProps.has(prop.kind)),
    ...blockCells(map.blocks),
    ...groundBlocked(map),
  ];
  return {
    nav: createNavGrid(map.cols, map.rows, blocked),
    bases,
    rally: perTeam((team) => rallyFor(team, bases[team])),
    casaRosada,
    buildSlots: perTeam((team) => buildSlotsFor(team, map)),
    seats,
  };
}
