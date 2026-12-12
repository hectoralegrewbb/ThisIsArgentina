import type { BuildingShape } from '../../factions/types';
import { ink } from './factionLooks';
import { createIsoArt, isoBox, onFace, type IsoArt } from './mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from './pixelCanvas';

const walls = { top: 0xf4f1ea, left: 0xdcd5c7, right: 0xc4bdae };
const wood = 0x5a3b2a;
const metal = 0x4b5263;
const glass = 0x9fd4ff;

const roofColors = (color: Rgb) => ({ top: color, left: shade(color, -0.15), right: shade(color, -0.3) });

/** Banderín en un mástil: el sello de facción que llevan todos los edificios. */
const pennant = (pc: PixelCanvas, at: Vec, height: number, primary: Rgb, accent: Rgb): void => {
  pc.rect(at.x, at.y - height, 1, height, 0x6b6b75).rect(at.x + 1, at.y - height, 5, 3, primary).set(at.x + 3, at.y - height + 1, accent);
};

/** Torreta chiquita arriba de un techo, apuntando al frente. */
const turretOn = (pc: PixelCanvas, at: Vec): void => {
  pc.rect(at.x - 3, at.y - 4, 7, 3, metal).rect(at.x - 2, at.y - 5, 5, 1, 0x6b7385).rect(at.x + 3, at.y - 4, 5, 1, ink);
};

/** Casa de barrio con techo del color propio (Unidad Básica, Centro Social, Bunker...). */
function hall(pc: PixelCanvas, north: Vec, primary: Rgb, accent: Rgb, turret: boolean): void {
  const box = isoBox(pc, north, 1, 1, 8, walls);
  isoBox(pc, { x: north.x, y: north.y - 8 }, 1, 1, 2, roofColors(primary));
  const door = onFace(box.west, box.south, 0.5, 4);
  pc.rect(door.x - 1, door.y, 2, 4, wood);
  const sign = onFace(box.south, box.east, 0.5, 6);
  pc.rect(sign.x - 2, sign.y, 5, 2, accent);
  const top = { x: north.x, y: north.y - 2 };
  if (turret) turretOn(pc, top);
  else pennant(pc, top, 9, primary, accent);
}

/** Puesto abierto con toldo a rayas, mostrador y una olla humeante (comedores, cambio). */
function stall(pc: PixelCanvas, north: Vec, primary: Rgb, accent: Rgb): void {
  const counter = isoBox(pc, { x: north.x, y: north.y + 4 }, 0.85, 0.85, 4, { top: 0xb9824f, left: 0x9a6a3e, right: 0x825834 });
  const posts = [counter.west, counter.south, counter.east].map((p) => ({ x: p.x, y: p.y - 4 }));
  posts.forEach((p) => pc.rect(p.x, p.y - 8, 1, 8, 0x6b6b75));
  // Toldo: franjas del color propio y blanco sobre los postes.
  const awning = { x: north.x, y: north.y - 6 };
  isoBox(pc, awning, 1, 1, 2, roofColors(primary));
  for (let i = 0; i < 4; i += 1) {
    const a = onFace({ x: awning.x - 16, y: awning.y + 8 }, { x: awning.x, y: awning.y + 16 }, 0.12 + i * 0.25, 2);
    pc.rect(a.x, a.y, 2, 2, 0xf4f1ea);
  }
  const pot = { x: north.x - 2, y: north.y + 2 };
  pc.ellipse(pot.x, pot.y, 3, 2, 0x3a3d4a).rect(pot.x - 3, pot.y - 2, 7, 2, 0x5a5f72);
  pc.set(pot.x - 1, pot.y - 5, 0xeeeeee, 180).set(pot.x + 1, pot.y - 7, 0xeeeeee, 140).set(pot.x, pot.y - 9, 0xeeeeee, 100);
  const sign = onFace(counter.south, counter.east, 0.5, 3);
  pc.rect(sign.x - 2, sign.y, 5, 2, accent);
}

/** Torre angosta: de vigilancia si dispara, antena si transmite. */
function tower(pc: PixelCanvas, north: Vec, primary: Rgb, accent: Rgb, turret: boolean): void {
  const shaftNorth = { x: north.x, y: north.y + 4 };
  const shaft = isoBox(pc, shaftNorth, 0.6, 0.6, 18, { top: 0xd0cabd, left: 0xb3ac9e, right: 0x99927f });
  const slit = onFace(shaft.west, shaft.south, 0.5, 10);
  pc.rect(slit.x - 1, slit.y, 2, 3, ink);
  const capNorth = { x: north.x, y: north.y - 14 };
  isoBox(pc, { x: capNorth.x, y: capNorth.y + 4 }, 0.85, 0.85, 4, roofColors(primary));
  const band = onFace(shaft.south, shaft.east, 0.5, 15);
  pc.rect(band.x - 2, band.y, 5, 1, accent);
  const top = { x: north.x + 1, y: capNorth.y };
  if (turret) {
    turretOn(pc, { x: top.x, y: top.y + 2 });
  } else {
    // Antena con dos platos y una lucecita.
    pc.rect(top.x, top.y - 12, 1, 12, 0x6b6b75).rect(top.x - 3, top.y - 8, 7, 1, 0x6b6b75);
    pc.ellipse(top.x - 4, top.y - 5, 2, 1, 0xdedad0).ellipse(top.x + 5, top.y - 9, 2, 1, 0xdedad0);
    pc.set(top.x, top.y - 13, accent);
  }
}

/** Oficina vidriada de dos pisos con cartel (fondos, sedes, comisarías). */
function office(pc: PixelCanvas, north: Vec, primary: Rgb, accent: Rgb): void {
  const box = isoBox(pc, north, 1, 1, 14, { top: 0xe6e3dc, left: 0xc9c5ba, right: 0xb1ac9f });
  for (let floor = 0; floor < 2; floor += 1) {
    for (let t = 0.2; t < 0.9; t += 0.3) {
      const w = onFace(box.west, box.south, t, 4 + floor * 6);
      const e = onFace(box.south, box.east, t, 4 + floor * 6);
      pc.rect(w.x, w.y, 2, 3, glass).rect(e.x, e.y, 2, 3, shade(glass, -0.2));
    }
  }
  const door = onFace(box.west, box.south, 0.5, 3);
  pc.rect(door.x - 1, door.y, 3, 3, metal);
  isoBox(pc, { x: north.x, y: north.y - 14 }, 1, 1, 1, roofColors(primary));
  const sign = { x: north.x - 4, y: north.y - 19 };
  pc.rect(sign.x, sign.y, 9, 4, primary).rect(sign.x + 1, sign.y + 1, 7, 2, accent);
  pennant(pc, { x: north.x + 6, y: north.y - 12 }, 8, primary, accent);
}

/** Edificio de facción de 1×1 según su silueta, con el color y el acento propios. */
export function drawBuildingArt(shape: BuildingShape, primary: Rgb, accent: Rgb, turret: boolean): IsoArt {
  const { pc, north } = createIsoArt(1, 1, 10, shape === 'tower' ? 22 : 12);
  if (shape === 'stall') stall(pc, north, primary, accent);
  else if (shape === 'tower') tower(pc, north, primary, accent, turret);
  else if (shape === 'office') office(pc, north, primary, accent);
  else hall(pc, north, primary, accent, turret);
  return { canvas: pc, anchor: north };
}
