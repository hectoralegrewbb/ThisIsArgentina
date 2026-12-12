import type Phaser from 'phaser';
import type { Footprint, MapLayout } from '../maps/layout';
import type { MapDef, PropKind } from '../maps/types';
import { gridToWorld } from './isoMath';
import { drawBlockArt } from './pixel/cityArt';
import { drawObjectiveArt } from './pixel/landmarkArt';
import { drawGroundArt, drawHedge, drawRopeArt, type IsoArt } from './pixel/mapArt';
import { pixelScale, registerCanvas, textureKeys } from './textureFactory';

/** Profundidad de un objeto con volumen: la línea media de su huella ordena bien contra las unidades. */
export const footprintDepth = (f: Footprint): number => gridToWorld(f.col + f.w / 2, f.row + f.d / 2).y;

/** Ubica un IsoArt con su esquina norte sobre la celda (col,row). */
export function placeIsoArt(scene: Phaser.Scene, key: string, art: { anchor: { x: number; y: number }; width: number; height: number }, f: Footprint): Phaser.GameObjects.Image {
  const north = gridToWorld(f.col, f.row);
  return scene.add
    .image(north.x, north.y, key)
    .setOrigin(art.anchor.x / art.width, art.anchor.y / art.height)
    .setScale(pixelScale)
    .setDepth(footprintDepth(f));
}

const sizeOf = (art: IsoArt): { anchor: { x: number; y: number }; width: number; height: number } => ({
  anchor: art.anchor,
  width: art.canvas.width,
  height: art.canvas.height,
});

/** Un prop ya puesto en el mundo, para darle vida (viento, roturas). */
export interface PlacedProp {
  kind: PropKind;
  col: number;
  row: number;
  image: Phaser.GameObjects.Image;
}

/** Arma el mundo visual: suelo, objetivo, manzanas, cobertura y props. Los edificios con vida son StructureView. */
export function buildWorld(scene: Phaser.Scene, map: MapDef, layout: MapLayout): PlacedProp[] {
  const ground = drawGroundArt(map);
  registerCanvas(scene, `ground:${map.id}`, ground.canvas);
  scene.add
    .image(-ground.anchor.x * pixelScale, -ground.anchor.y * pixelScale, `ground:${map.id}`)
    .setOrigin(0, 0)
    .setScale(pixelScale)
    .setDepth(-10000);

  const objective = drawObjectiveArt(map.objective.art);
  const objectiveKey = `objective:${map.objective.art}`;
  registerCanvas(scene, objectiveKey, objective.canvas);
  placeIsoArt(scene, objectiveKey, sizeOf(objective), layout.casaRosada);

  const cover = map.indoor ? drawRopeArt() : drawHedge();
  const coverKey = map.indoor ? 'cover:rope' : 'cover:hedge';
  registerCanvas(scene, coverKey, cover.canvas);
  map.coverTiles.forEach((cell) => placeIsoArt(scene, coverKey, sizeOf(cover), { ...cell, w: 1, d: 1 }));

  map.blocks.forEach((block, i) => {
    const art = drawBlockArt(block, map.seed + i);
    const key = `block:${map.id}:${i}`;
    registerCanvas(scene, key, art.canvas);
    placeIsoArt(scene, key, sizeOf(art), block);
  });

  return map.decorativeProps.map((prop) => {
    const p = gridToWorld(prop.col + 0.5, prop.row + 0.5);
    const key = textureKeys.prop(prop.kind);
    const art = anchoredSize(scene, key);
    const image = scene.add.image(p.x, p.y, key).setOrigin(art.anchor.x / art.width, art.anchor.y / art.height).setScale(pixelScale).setDepth(p.y);
    return { kind: prop.kind, col: prop.col, row: prop.row, image };
  });
}

/** Tamaño y ancla que BootScene guardó en la textura. */
export function anchoredSize(scene: Phaser.Scene, key: string): { anchor: { x: number; y: number }; width: number; height: number } {
  const texture = scene.textures.get(key);
  const source = texture.getSourceImage();
  const anchor = (texture.customData as { anchor?: { x: number; y: number } }).anchor ?? { x: source.width / 2, y: source.height };
  return { anchor, width: source.width, height: source.height };
}
