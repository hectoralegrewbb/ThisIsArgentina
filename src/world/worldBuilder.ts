import type Phaser from 'phaser';
import type { FactionId } from '../factions';
import type { Footprint, MapLayout } from '../maps/layout';
import type { MapDef } from '../maps/types';
import { gridToWorld } from './isoMath';
import { drawCasaRosada, drawGroundArt, drawHedge, type IsoArt } from './pixel/mapArt';
import { pixelScale, registerCanvas, textureKeys } from './textureFactory';

/** Profundidad de un objeto con volumen: la línea media de su huella ordena bien contra las unidades. */
export const footprintDepth = (f: Footprint): number => gridToWorld(f.col + f.w / 2, f.row + f.d / 2).y;

/** Ubica un IsoArt con su esquina norte sobre la celda (col,row). */
function placeIsoArt(scene: Phaser.Scene, key: string, art: { anchor: { x: number; y: number }; width: number; height: number }, f: Footprint): Phaser.GameObjects.Image {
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

/** Arma el mundo visual: suelo, Casa Rosada, cobertura, props y las dos bases. */
export function buildWorld(scene: Phaser.Scene, map: MapDef, layout: MapLayout, factionsByTeam: { player: FactionId; enemy: FactionId }): void {
  const ground = drawGroundArt(map);
  registerCanvas(scene, `ground:${map.id}`, ground.canvas);
  scene.add
    .image(-ground.anchor.x * pixelScale, -ground.anchor.y * pixelScale, `ground:${map.id}`)
    .setOrigin(0, 0)
    .setScale(pixelScale)
    .setDepth(-10000);

  const casa = drawCasaRosada();
  registerCanvas(scene, 'casaRosada', casa.canvas);
  placeIsoArt(scene, 'casaRosada', sizeOf(casa), layout.casaRosada);

  const hedge = drawHedge();
  registerCanvas(scene, 'hedge', hedge.canvas);
  map.coverTiles.forEach((cell) => placeIsoArt(scene, 'hedge', sizeOf(hedge), { ...cell, w: 1, d: 1 }));

  for (const prop of map.decorativeProps) {
    const p = gridToWorld(prop.col + 0.5, prop.row + 0.5);
    const key = textureKeys.prop(prop.kind);
    const art = anchoredSize(scene, key);
    scene.add.image(p.x, p.y, key).setOrigin(art.anchor.x / art.width, art.anchor.y / art.height).setScale(pixelScale).setDepth(p.y);
  }

  (['player', 'enemy'] as const).forEach((team) => {
    const key = textureKeys.base(factionsByTeam[team]);
    placeIsoArt(scene, key, anchoredSize(scene, key), layout.bases[team]);
  });
}

/** Tamaño y ancla que BootScene guardó en la textura. */
function anchoredSize(scene: Phaser.Scene, key: string): { anchor: { x: number; y: number }; width: number; height: number } {
  const texture = scene.textures.get(key);
  const source = texture.getSourceImage();
  const anchor = (texture.customData as { anchor?: { x: number; y: number } }).anchor ?? { x: source.width / 2, y: source.height };
  return { anchor, width: source.width, height: source.height };
}
