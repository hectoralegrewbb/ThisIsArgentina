import type { ObjectiveArt } from '../../maps/types';
import { ink } from './factionLooks';
import { tileArtHeight, tileArtWidth, type IsoArt } from './groundArt';
import { createIsoArt, drawCasaRosada, isoBox, onFace } from './mapArt';
import { shade, type PixelCanvas, type Vec } from './pixelCanvas';

const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

/** Centro de la huella de 3×2 visto desde su esquina norte. */
const centerOf = (north: Vec): Vec => ({ x: north.x + halfW / 2, y: north.y + 2.5 * halfH });

const argentineFlag = (pc: PixelCanvas, x: number, y: number, length = 9): void => {
  [0x74acdf, 0xffffff, 0x74acdf].forEach((color, i) => pc.rect(x, y + i * 2, length, 2, color));
  pc.set(x + Math.floor(length / 2), y + 2, 0xf6b40e);
};

/** Obelisco porteño sobre su isla de pasto y adoquín. */
function drawObelisco(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 70, 4);
  isoBox(pc, north, 3, 2, 2, { top: 0x79bd62, left: 0x8a6d4f, right: 0x6e5640 });
  const c = centerOf({ x: north.x, y: north.y - 2 });
  const shaft = isoBox(pc, { x: c.x, y: c.y - halfH * 0.6 }, 0.6, 0.6, 62, { top: 0xffffff, left: 0xf4f1ea, right: 0xd9d4c8 });
  const tip = { x: shaft.south.x, y: shaft.south.y - 62 - halfH * 0.6 - 6 };
  pc.polygon([{ x: tip.x - 5, y: tip.y + 6 }, { x: tip.x, y: tip.y + 9 }, { x: tip.x + 5, y: tip.y + 6 }, { x: tip.x, y: tip.y }], 0xe8e4da);
  pc.line(tip.x, tip.y, tip.x, tip.y + 9, 0xcfcabd);
  [12, 22].forEach((lift) => {
    const win = onFace(shaft.west, shaft.south, 0.5, 52 - lift);
    pc.rect(win.x - 1, win.y, 2, 2, 0x6b7385);
  });
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Monumento a la Bandera: explanada, escalinata y la torre con su mástil. */
function drawMonumentoBandera(): IsoArt {
  const stone = { top: 0xe6dcc3, left: 0xd8cfb8, right: 0xbdb39b };
  const { pc, north } = createIsoArt(3, 2, 56, 16);
  const deck = isoBox(pc, north, 3, 2, 6, stone);
  for (let t = 0.1; t < 1; t += 0.12) {
    const step = onFace(deck.west, deck.south, t, 2);
    pc.rect(step.x - 1, step.y, 3, 1, shade(stone.left, -0.15));
  }
  const towerNorth = { x: north.x + halfW * 0.3, y: north.y - 6 + halfH * 0.5 };
  const tower = isoBox(pc, towerNorth, 1, 1, 46, stone);
  for (let lift = 8; lift < 44; lift += 6) {
    const a = onFace(tower.west, tower.south, 0.5, lift);
    const b = onFace(tower.south, tower.east, 0.5, lift);
    pc.rect(a.x, a.y, 1, 4, shade(stone.left, -0.2)).rect(b.x, b.y, 1, 4, shade(stone.right, -0.2));
  }
  const top = { x: towerNorth.x, y: towerNorth.y - 46 + halfH };
  pc.rect(top.x, top.y - 18, 1, 18, 0x6b6b75);
  argentineFlag(pc, top.x + 1, top.y - 18, 10);
  const prow = onFace(deck.south, deck.east, 0.7, 6);
  pc.polygon([{ x: prow.x - 6, y: prow.y }, { x: prow.x + 6, y: prow.y - 3 }, { x: prow.x + 2, y: prow.y - 10 }], stone.top);
  pc.ellipse(prow.x - 1, prow.y - 2, 1, 1, 0xf6c445);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Cabildo colonial: recova de arcos, techo de tejas y torre con cúpula. */
function drawCabildo(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 36, 6);
  const walls = isoBox(pc, north, 3, 2, 18, { top: 0xc66a4c, left: 0xf7f3ea, right: 0xe0d9ca });
  for (let t = 0.08; t < 0.95; t += 0.14) {
    const arch = onFace(walls.west, walls.south, t, 2);
    pc.rect(arch.x - 1, arch.y - 5, 3, 5, 0x7a5b46).set(arch.x, arch.y - 6, 0x7a5b46);
    const win = onFace(walls.west, walls.south, t, 13);
    pc.rect(win.x, win.y, 2, 3, 0x2f6b4f);
  }
  for (let t = 0.06; t < 0.95; t += 0.1) {
    const arch = onFace(walls.south, walls.east, t, 2);
    pc.rect(arch.x - 1, arch.y - 5, 3, 5, 0x6a4c3a).set(arch.x, arch.y - 6, 0x6a4c3a);
    const win = onFace(walls.south, walls.east, t, 13);
    pc.rect(win.x, win.y, 2, 3, 0x2f6b4f);
  }
  const towerNorth = { x: north.x + halfW * 0.7, y: north.y - 18 + halfH * 1.6 };
  isoBox(pc, towerNorth, 0.7, 0.7, 14, { top: 0xf7f3ea, left: 0xf7f3ea, right: 0xe0d9ca });
  const dome = { x: towerNorth.x, y: towerNorth.y - 14 + halfH * 0.7 };
  pc.ellipse(dome.x, dome.y - 2, 5, 4, 0xc66a4c).ellipse(dome.x - 1, dome.y - 3, 2, 2, shade(0xc66a4c, 0.25));
  pc.rect(dome.x, dome.y - 10, 1, 5, 0x6b6b75).set(dome.x - 1, dome.y - 8, 0x6b6b75).set(dome.x + 1, dome.y - 8, 0x6b6b75);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Bóveda del Banco Central: bloque de granito con la puerta redonda entreabierta. */
function drawBoveda(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 26, 8);
  const body = isoBox(pc, north, 3, 2, 24, { top: 0x8e93a3, left: 0x6f7486, right: 0x5a5f70 });
  const door = onFace(body.west, body.south, 0.5, 12);
  pc.ellipse(door.x, door.y, 9, 9, 0x2c3344).ellipse(door.x, door.y, 8, 8, 0xc9ced8).ellipse(door.x, door.y, 6, 6, 0xaab0bd);
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) pc.set(door.x + Math.round(Math.cos(a) * 7), door.y + Math.round(Math.sin(a) * 7), 0x5a5f70);
  pc.line(door.x - 4, door.y, door.x + 4, door.y, 0x5a5f70).line(door.x, door.y - 4, door.x, door.y + 4, 0x5a5f70);
  pc.ellipse(door.x, door.y, 1, 1, 0xf6c445);
  const sign = onFace(body.south, body.east, 0.5, 18);
  pc.rect(sign.x - 8, sign.y, 16, 4, 0xf6c445).rect(sign.x - 7, sign.y + 1, 14, 2, 0xd8a52a);
  const gold = onFace(body.south, body.east, 0.3, 3);
  pc.rect(gold.x - 3, gold.y, 7, 2, 0xffd75e).rect(gold.x - 2, gold.y - 2, 5, 2, 0xffe27a);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** El despacho: tarima con alfombra, escritorio, sillón y dos banderas. */
function drawSillon(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 30, 4);
  isoBox(pc, north, 3, 2, 4, { top: 0xb8323a, left: 0xe4e1d9, right: 0xc9c5ba });
  const c = centerOf({ x: north.x, y: north.y - 4 });
  isoBox(pc, { x: c.x - 4, y: c.y - 4 }, 1.4, 0.6, 8, { top: 0x8e5f37, left: 0x6d4528, right: 0x5a3820 });
  // Respaldo alto de terciopelo con marco dorado.
  pc.rect(c.x - 3, c.y - 26, 9, 14, 0xf6c445).rect(c.x - 2, c.y - 25, 7, 12, 0x9c2530).rect(c.x - 1, c.y - 24, 5, 2, 0xb8323a);
  pc.rect(c.x - 3, c.y - 12, 9, 3, 0xb8323a);
  pc.set(c.x + 1, c.y - 28, 0xf6c445).rect(c.x, c.y - 27, 3, 1, 0xf6c445);
  [-14, 16].forEach((dx) => {
    pc.rect(c.x + dx, c.y - 26, 1, 24, 0xc9a24a);
    argentineFlag(pc, c.x + dx + 1, c.y - 26, 7);
  });
  pc.rect(c.x + 2, c.y - 14, 3, 2, 0xf4f1ea);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Cartel verde de autopista sobre dos postes: "Capital" y la flecha para arriba. */
function drawCartel(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 44, 10);
  isoBox(pc, north, 3, 2, 2, { top: 0x79bd62, left: 0x8a6d4f, right: 0x6e5640 });
  const c = centerOf({ x: north.x, y: north.y - 2 });
  [-13, 13].forEach((dx) => pc.rect(c.x + dx, c.y - 30, 2, 30, 0x8d93a1).rect(c.x + dx, c.y - 30, 1, 30, 0xb5bac6));
  const top = c.y - 44;
  pc.rect(c.x - 19, top, 38, 18, 0xf4f1ea).rect(c.x - 18, top + 1, 36, 16, 0x1f7a4d);
  // "CAPITAL" en bloques de 3 px y la flecha hacia el puente.
  const letters = [[0, 1, 1], [1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 1, 1], [1, 1, 1], [1, 0, 0]];
  letters.forEach((cols, i) => cols.forEach((on, row) => on && pc.rect(c.x - 15 + i * 4, top + 4 + row * 2, 3, 2, 0xffffff)));
  pc.rect(c.x + 13, top + 5, 2, 9, 0xffffff).polygon([{ x: c.x + 10, y: top + 7 }, { x: c.x + 14, y: top + 2 }, { x: c.x + 18, y: top + 7 }], 0xffffff);
  pc.rect(c.x - 15, top + 13, 22, 1, 0xf6c445);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Congreso: edificio claro con columnas al frente y la cúpula verde de cobre arriba. */
function drawCongreso(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 64, 6);
  const walls = isoBox(pc, north, 3, 2, 22, { top: 0xd9d4c8, left: 0xf4f1ea, right: 0xdcd6ca });
  for (let t = 0.12; t < 0.95; t += 0.12) {
    const col = onFace(walls.west, walls.south, t, 2);
    pc.rect(col.x, col.y - 16, 2, 16, 0xffffff).rect(col.x + 1, col.y - 16, 1, 16, 0xe0dbd0);
  }
  for (let t = 0.1; t < 0.95; t += 0.18) {
    const win = onFace(walls.south, walls.east, t, 12);
    pc.rect(win.x, win.y, 2, 4, 0x5a6478);
  }
  const front = onFace(walls.west, walls.south, 0.5, 22);
  pc.polygon([{ x: front.x - 14, y: front.y + 2 }, { x: front.x, y: front.y - 6 }, { x: front.x + 14, y: front.y + 2 }], 0xece7dc);
  const drumNorth = { x: north.x + halfW * 0.9, y: north.y - 22 + halfH * 1.7 };
  const drum = isoBox(pc, drumNorth, 0.9, 0.9, 12, { top: 0xf4f1ea, left: 0xf4f1ea, right: 0xdcd6ca });
  const dome = { x: drum.south.x, y: drumNorth.y - 12 + halfH * 0.6 };
  pc.ellipse(dome.x, dome.y, 10, 9, 0x5fae9a).ellipse(dome.x - 3, dome.y - 3, 4, 4, 0x8ad1bd).rect(dome.x - 10, dome.y + 2, 21, 2, 0x4a8f7e);
  pc.rect(dome.x, dome.y - 15, 1, 6, 0x6b6b75).ellipse(dome.x, dome.y - 10, 2, 1, 0x5fae9a);
  argentineFlag(pc, dome.x + 1, dome.y - 15, 6);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

/** Móvil de la tele: camioneta blanca con la franja celeste, el cartel de EN VIVO y la antena. */
function drawMovilTele(): IsoArt {
  const { pc, north } = createIsoArt(3, 2, 48, 8);
  pc.ellipse(centerOf(north).x, centerOf(north).y + 2, 30, 9, shade(0x3a3f52, 0.15));
  const body = isoBox(pc, { x: north.x + halfW * 0.25, y: north.y + halfH * 0.3 }, 2.4, 1.5, 20, { top: 0xf4f1ea, left: 0xffffff, right: 0xdcd6ca });
  // Franja celeste a lo largo y ventanas de la cabina adelante.
  for (let t = 0.02; t < 0.98; t += 0.02) {
    const stripe = onFace(body.west, body.south, t, 8);
    pc.rect(stripe.x, stripe.y, 2, 2, 0x74acdf);
  }
  const cab = onFace(body.south, body.east, 0.5, 16);
  pc.rect(cab.x - 7, cab.y, 14, 6, 0x3e4a60).rect(cab.x - 6, cab.y + 1, 4, 2, 0x9fd4ff).rect(cab.x + 4, cab.y + 2, 2, 3, 0xffd23f);
  [0.18, 0.78].forEach((t) => {
    const wheel = onFace(body.west, body.south, t, -1);
    pc.ellipse(wheel.x, wheel.y, 3, 2, 0x26262e).set(wheel.x, wheel.y, 0x8d93a1);
  });
  // Cartel EN VIVO en rojo sobre el costado.
  const sign = onFace(body.west, body.south, 0.45, 17);
  pc.rect(sign.x - 8, sign.y, 16, 5, 0xd83a3a).rect(sign.x - 6, sign.y + 2, 1, 1, 0xffffff).rect(sign.x - 3, sign.y + 2, 6, 1, 0xffffff).ellipse(sign.x + 6, sign.y + 2, 1, 1, 0xffffff);
  // Antena parabólica en el techo.
  const roof = { x: body.south.x - halfW * 0.4, y: body.south.y - 20 - halfH * 0.9 };
  pc.rect(roof.x, roof.y - 12, 2, 12, 0x6b7385).ellipse(roof.x + 2, roof.y - 17, 9, 6, 0x9aa1b0).ellipse(roof.x + 3, roof.y - 18, 6, 4, 0xe8eef4);
  pc.line(roof.x + 3, roof.y - 18, roof.x + 9, roof.y - 23, 0x6b7385).set(roof.x + 9, roof.y - 24, 0xd83a3a);
  pc.outline(ink);
  return { canvas: pc, anchor: north };
}

const painters: Record<ObjectiveArt, () => IsoArt> = {
  congreso: drawCongreso,
  movilTele: drawMovilTele,
  cartel: drawCartel,
  casaRosada: drawCasaRosada,
  obelisco: drawObelisco,
  monumentoBandera: drawMonumentoBandera,
  cabildo: drawCabildo,
  boveda: drawBoveda,
  sillon: drawSillon,
};

/** Arte del objetivo central de cada mapa (huella de 3×2). */
export const drawObjectiveArt = (art: ObjectiveArt): IsoArt => painters[art]();
