import Phaser from 'phaser';
import { createRng } from '../core/rng';
import type { GridPoint, MapDef } from '../maps/types';
import { gridToWorld, tileHeight, tileWidth } from './isoMath';

const colors = {
  stone: [0xd8c8a8, 0xd2c09e, 0xdccdae],
  path: 0xeee3cc,
  grass: [0x7dbb63, 0x74b25b, 0x86c26c],
  edgeLeft: 0x8a7a63,
  edgeRight: 0x6f614f,
  hedgeTop: 0x5f9e4f,
  hedgeLeft: 0x4a7f3d,
  hedgeRight: 0x3d6c33,
};

export interface IsoBoxColors {
  top: number;
  left: number;
  right: number;
}

/** Caja isométrica que ocupa w×d celdas con altura h en píxeles, apoyada en (col,row). */
export function drawIsoBox(
  g: Phaser.GameObjects.Graphics,
  col: number,
  row: number,
  w: number,
  d: number,
  h: number,
  boxColors: IsoBoxColors,
): void {
  const n = gridToWorld(col, row);
  const e = gridToWorld(col + w, row);
  const s = gridToWorld(col + w, row + d);
  const west = gridToWorld(col, row + d);
  g.fillStyle(boxColors.left, 1);
  g.fillPoints([pt(west.x, west.y), pt(s.x, s.y), pt(s.x, s.y - h), pt(west.x, west.y - h)], true);
  g.fillStyle(boxColors.right, 1);
  g.fillPoints([pt(s.x, s.y), pt(e.x, e.y), pt(e.x, e.y - h), pt(s.x, s.y - h)], true);
  g.fillStyle(boxColors.top, 1);
  g.fillPoints([pt(n.x, n.y - h), pt(e.x, e.y - h), pt(s.x, s.y - h), pt(west.x, west.y - h)], true);
}

const pt = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);

const isOn = (list: GridPoint[], col: number, row: number): boolean => list.some((p) => p.col === col && p.row === row);

/** Dibuja el suelo una sola vez (losas, pasto, camino) con un borde que le da espesor 2.5D. */
export function drawGround(scene: Phaser.Scene, map: MapDef): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(-10000);
  const rng = createRng(map.seed);
  const mid = Math.floor(map.cols / 2);

  // espesor de la losa
  const southWest = gridToWorld(0, map.rows);
  const south = gridToWorld(map.cols, map.rows);
  const east = gridToWorld(map.cols, 0);
  const slab = 22;
  g.fillStyle(colors.edgeLeft, 1);
  g.fillPoints([pt(southWest.x, southWest.y), pt(south.x, south.y), pt(south.x, south.y + slab), pt(southWest.x, southWest.y + slab)], true);
  g.fillStyle(colors.edgeRight, 1);
  g.fillPoints([pt(south.x, south.y), pt(east.x, east.y), pt(east.x, east.y + slab), pt(south.x, south.y + slab)], true);

  for (let row = 0; row < map.rows; row += 1) {
    for (let col = 0; col < map.cols; col += 1) {
      const edgeDistance = Math.min(col, row, map.cols - 1 - col, map.rows - 1 - row);
      const isPath = Math.abs(col - mid) <= 0 || Math.abs(row - mid) <= 0;
      const pick = Math.floor(rng() * 3);
      let fill = colors.stone[pick];
      if (edgeDistance < 2) fill = colors.grass[pick];
      else if (isPath) fill = colors.path;
      const p = gridToWorld(col, row);
      g.fillStyle(fill, 1);
      g.fillPoints(
        [pt(p.x, p.y), pt(p.x + tileWidth / 2, p.y + tileHeight / 2), pt(p.x, p.y + tileHeight), pt(p.x - tileWidth / 2, p.y + tileHeight / 2)],
        true,
      );
      g.lineStyle(1, 0x000000, 0.05);
      g.strokePoints(
        [pt(p.x, p.y), pt(p.x + tileWidth / 2, p.y + tileHeight / 2), pt(p.x, p.y + tileHeight), pt(p.x - tileWidth / 2, p.y + tileHeight / 2)],
        true,
      );
      if (isOn(map.chokePoints, col, row)) {
        g.fillStyle(0xffffff, 0.18);
        g.fillCircle(p.x, p.y + tileHeight / 2, 10);
      }
    }
  }
  return g;
}

/** Objetos con volumen (cobertura, Casa Rosada, props), cada uno con depth por su Y para ordenarse. */
export function drawStructures(scene: Phaser.Scene, map: MapDef): void {
  for (const cover of map.coverTiles) {
    const g = scene.add.graphics();
    drawIsoBox(g, cover.col + 0.1, cover.row + 0.1, 0.8, 0.8, 16, { top: colors.hedgeTop, left: colors.hedgeLeft, right: colors.hedgeRight });
    g.setDepth(gridToWorld(cover.col + 1, cover.row + 1).y);
  }

  // Casa Rosada (objetivo) — placeholder volumétrico
  const objective = map.objectiveTile;
  const casa = scene.add.graphics();
  drawIsoBox(casa, objective.col - 1, objective.row - 1, 3, 2, 54, { top: 0xf2b8bd, left: 0xd98a92, right: 0xc4737c });
  drawIsoBox(casa, objective.col - 0.2, objective.row - 0.6, 1.4, 1.1, 74, { top: 0xf7c9cd, left: 0xe0979e, right: 0xcd8189 });
  const flagBase = gridToWorld(objective.col + 0.5, objective.row);
  casa.fillStyle(0x6b6b6b, 1);
  casa.fillRect(flagBase.x - 1, flagBase.y - 120, 3, 46);
  casa.fillStyle(0x74acdf, 1);
  casa.fillRect(flagBase.x + 2, flagBase.y - 120, 24, 6);
  casa.fillStyle(0xffffff, 1);
  casa.fillRect(flagBase.x + 2, flagBase.y - 114, 24, 6);
  casa.fillStyle(0x74acdf, 1);
  casa.fillRect(flagBase.x + 2, flagBase.y - 108, 24, 6);
  casa.fillStyle(0xf6b40e, 1);
  casa.fillCircle(flagBase.x + 14, flagBase.y - 111, 2);
  casa.setDepth(gridToWorld(objective.col + 2, objective.row + 1).y);

  for (const prop of map.decorativeProps) {
    const g = scene.add.graphics();
    const p = gridToWorld(prop.col + 0.5, prop.row + 0.5);
    switch (prop.kind) {
      case 'tree':
        g.fillStyle(0x000000, 0.18).fillEllipse(p.x, p.y + 4, 40, 16);
        g.fillStyle(0x6d4c35, 1).fillRect(p.x - 3, p.y - 22, 6, 24);
        g.fillStyle(0x4f9a49, 1).fillCircle(p.x, p.y - 34, 20);
        g.fillStyle(0x67b45d, 1).fillCircle(p.x - 6, p.y - 40, 12);
        break;
      case 'lamp':
        g.fillStyle(0x2c3344, 1).fillRect(p.x - 2, p.y - 44, 4, 46);
        g.fillStyle(0xfff1b8, 1).fillCircle(p.x, p.y - 46, 6);
        break;
      case 'bench':
        drawIsoBox(g, prop.col + 0.2, prop.row + 0.35, 0.6, 0.3, 10, { top: 0xa0714c, left: 0x7d573a, right: 0x6b4a31 });
        break;
      case 'monument':
        drawIsoBox(g, prop.col + 0.2, prop.row + 0.2, 0.6, 0.6, 12, { top: 0xf4f1ea, left: 0xd5d0c4, right: 0xc2bcaf });
        drawIsoBox(g, prop.col + 0.35, prop.row + 0.35, 0.3, 0.3, 70, { top: 0xffffff, left: 0xe4e0d6, right: 0xcfcabd });
        break;
      case 'bombo':
        g.fillStyle(0x000000, 0.18).fillEllipse(p.x, p.y + 2, 30, 12);
        g.fillStyle(0xe2453c, 1).fillEllipse(p.x, p.y - 10, 26, 22);
        g.fillStyle(0xffffff, 1).fillEllipse(p.x, p.y - 10, 18, 16);
        break;
      default:
        break;
    }
    g.setDepth(p.y);
  }
}
