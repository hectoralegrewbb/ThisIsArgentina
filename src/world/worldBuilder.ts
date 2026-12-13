import type Phaser from 'phaser';
import type { Footprint, MapLayout } from '../maps/layout';
import { mapArtId } from '../maps/artId';
import type { MapDef, PropKind } from '../maps/types';
import { gridToWorld, isoRaw } from './isoMath';
import { drawBlockArt } from './pixel/cityArt';
import { plantKey, speciesAt } from './pixel/plantArt';
import { drawObjectiveArt } from './pixel/landmarkArt';
import { drawGroundArt, drawHedge, drawRopeArt, type IsoArt } from './pixel/mapArt';
import { pixelScale, registerCanvas, textureKeys } from './textureFactory';
import { rectToView, viewMirrored, viewQuarter } from './viewRotation';

/** Profundidad de un objeto con volumen: la línea media de su huella ordena bien contra las unidades. */
export const footprintDepth = (f: Footprint): number => gridToWorld(f.col + f.w / 2, f.row + f.d / 2).y;

export interface ArtSize {
  anchor: { x: number; y: number };
  width: number;
  height: number;
}

/**
 * Esquina norte (en el mundo) y espejo con el giro actual. En cuartos impares el arte se espeja:
 * una caja de w×d espejada se ve como d×w, que es justo la huella girada.
 */
export function isoArtPose(art: ArtSize, f: Footprint): { x: number; y: number; flip: boolean; originX: number; originY: number } {
  const view = rectToView(f);
  const north = isoRaw(view.col, view.row);
  const flip = viewMirrored();
  const originX = art.anchor.x / art.width;
  return { x: north.x, y: north.y, flip, originX: flip ? 1 - originX : originX, originY: art.anchor.y / art.height };
}

/** Acomoda una imagen con su esquina norte sobre la huella (respeta el giro de la vista). */
export function layoutIsoArt(image: Phaser.GameObjects.Image, art: ArtSize, f: Footprint): Phaser.GameObjects.Image {
  const pose = isoArtPose(art, f);
  return image.setPosition(pose.x, pose.y).setFlipX(pose.flip).setOrigin(pose.originX, pose.originY).setDepth(footprintDepth(f));
}

/** Acomoda un prop parado en el centro de su casilla (respeta el giro de la vista). */
export function layoutPointArt(image: Phaser.GameObjects.Image, art: ArtSize, col: number, row: number, depthOffset = 0): Phaser.GameObjects.Image {
  const p = gridToWorld(col + 0.5, row + 0.5);
  const flip = viewMirrored();
  const originX = art.anchor.x / art.width;
  return image.setPosition(p.x, p.y).setFlipX(flip).setOrigin(flip ? 1 - originX : originX, art.anchor.y / art.height).setDepth(p.y + depthOffset);
}

/** Ubica un IsoArt con su esquina norte sobre la celda (col,row). */
export function placeIsoArt(scene: Phaser.Scene, key: string, art: ArtSize, f: Footprint): Phaser.GameObjects.Image {
  return layoutIsoArt(scene.add.image(0, 0, key).setScale(pixelScale), art, f);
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

/** El mundo fijo armado: props con vida y una forma de reacomodar todo al girar la vista. */
export interface BuiltWorld {
  props: PlacedProp[];
  /** La imagen del suelo (una sola, se cambia de textura al girar). */
  ground: Phaser.GameObjects.Image;
  /** Vuelve a ubicar suelo, objetivo, manzanas, cobertura y props con el giro actual. */
  relayout(): void;
}

/** Suelo girado: se dibuja una vez por cuarto de vuelta y queda en caché. */
function groundKey(scene: Phaser.Scene, map: MapDef): { key: string; anchor: { x: number; y: number } } {
  const quarter = viewQuarter();
  const key = `ground:${mapArtId(map)}:q${quarter}`;
  const anchor = { x: map.rows * 16, y: 0 };
  if (!scene.textures.exists(key)) registerCanvas(scene, key, drawGroundArt(map, quarter).canvas);
  return { key, anchor };
}

/** Arma el mundo visual: suelo, objetivo, manzanas, cobertura y props. Los edificios con vida son StructureView. */
export function buildWorld(scene: Phaser.Scene, map: MapDef, layout: MapLayout): BuiltWorld {
  const firstGround = groundKey(scene, map);
  const groundImage = scene.add
    .image(-firstGround.anchor.x * pixelScale, -firstGround.anchor.y * pixelScale, firstGround.key)
    .setOrigin(0, 0)
    .setScale(pixelScale)
    .setDepth(-10000);
  const statics: Array<{ image: Phaser.GameObjects.Image; art: ArtSize; f: Footprint }> = [];
  const placeStatic = (key: string, art: ArtSize, f: Footprint): void => {
    statics.push({ image: placeIsoArt(scene, key, art, f), art, f });
  };

  const objective = drawObjectiveArt(map.objective.art);
  const objectiveKey = `objective:${map.objective.art}`;
  registerCanvas(scene, objectiveKey, objective.canvas);
  placeStatic(objectiveKey, sizeOf(objective), layout.casaRosada);

  const cover = map.indoor ? drawRopeArt() : drawHedge();
  const coverKey = map.indoor ? 'cover:rope' : 'cover:hedge';
  registerCanvas(scene, coverKey, cover.canvas);
  map.coverTiles.forEach((cell) => placeStatic(coverKey, sizeOf(cover), { ...cell, w: 1, d: 1 }));

  map.blocks.forEach((block, i) => {
    const art = drawBlockArt(block, map.seed + i);
    const key = `block:${mapArtId(map)}:${i}`;
    registerCanvas(scene, key, art.canvas);
    placeStatic(key, sizeOf(art), block);
  });

  const props = map.decorativeProps.map((prop) => {
    const species = speciesAt(prop.kind, prop.col, prop.row, map.seed);
    const key = species ? plantKey(prop.kind, species.id) : textureKeys.prop(prop.kind);
    const image = layoutPointArt(scene.add.image(0, 0, key).setScale(pixelScale), anchoredSize(scene, key), prop.col, prop.row);
    return { kind: prop.kind, col: prop.col, row: prop.row, image };
  });

  return {
    props,
    ground: groundImage,
    relayout: () => {
      groundImage.setTexture(groundKey(scene, map).key);
      statics.forEach(({ image, art, f }) => layoutIsoArt(image, art, f));
    },
  };
}

/** Tamaño y ancla que BootScene guardó en la textura. */
export function anchoredSize(scene: Phaser.Scene, key: string): { anchor: { x: number; y: number }; width: number; height: number } {
  const texture = scene.textures.get(key);
  const source = texture.getSourceImage();
  const anchor = (texture.customData as { anchor?: { x: number; y: number } }).anchor ?? { x: source.width / 2, y: source.height };
  return { anchor, width: source.width, height: source.height };
}
