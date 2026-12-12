import type { PropKind } from '../../maps/types';
import { ink } from './factionLooks';
import { tileArtHeight, tileArtWidth, type IsoArt } from './groundArt';
import { isoBox, onFace, type BoxColors } from './mapArt';
import { PixelCanvas, shade, type Rgb, type Vec } from './pixelCanvas';

const halfW = tileArtWidth / 2;
const halfH = tileArtHeight / 2;

/** Caja de w×d casillas centrada en `base` (el centro de la casilla del prop). */
export const centeredBox = (pc: PixelCanvas, base: Vec, w: number, d: number, h: number, colors: BoxColors, lift = 0): ReturnType<typeof isoBox> => {
  const north = { x: base.x - ((w - d) * halfW) / 2, y: base.y - ((w + d) * halfH) / 2 - lift };
  return isoBox(pc, north, w, d, h, colors);
};

const tones = (color: Rgb): BoxColors => ({ top: shade(color, 0.15), left: color, right: shade(color, -0.2) });

type Painter = (pc: PixelCanvas, base: Vec) => void;

const painters: Record<PropKind, Painter> = {
  tree: (pc, base) => {
    pc.rect(base.x - 1, base.y - 12, 3, 12, 0x6d4c35).set(base.x + 1, base.y - 6, 0x4f3526);
    pc.ellipse(base.x, base.y - 20, 10, 9, 0x3f8040).ellipse(base.x - 2, base.y - 22, 8, 7, 0x4f9a49).ellipse(base.x - 4, base.y - 24, 4, 3, 0x67b45d);
    [[-6, -18], [4, -26], [6, -16], [-1, -28]].forEach(([dx, dy]) => pc.set(base.x + dx, base.y + dy, 0x8fd07a));
  },
  lamp: (pc, base) => {
    pc.ellipse(base.x, base.y - 24, 6, 5, 0xfff1b8, 40);
    pc.rect(base.x, base.y - 22, 1, 22, 0x2c3344).rect(base.x - 1, base.y - 2, 3, 2, 0x2c3344);
    pc.rect(base.x - 2, base.y - 26, 5, 4, 0x2c3344).rect(base.x - 1, base.y - 25, 3, 2, 0xfff1b8);
  },
  bench: (pc, base) => {
    pc.polygon([{ x: base.x - 8, y: base.y - 4 }, { x: base.x + 2, y: base.y - 9 }, { x: base.x + 8, y: base.y - 6 }, { x: base.x - 2, y: base.y - 1 }], 0xa0714c);
    pc.line(base.x - 7, base.y - 3, base.x - 7, base.y, 0x5b3e28).line(base.x + 7, base.y - 6, base.x + 7, base.y - 3, 0x5b3e28);
    pc.line(base.x - 8, base.y - 7, base.x + 2, base.y - 12, 0x7d573a);
  },
  monument: (pc, base) => {
    pc.rect(base.x - 6, base.y - 5, 13, 5, 0xd5d0c4).rect(base.x - 6, base.y - 6, 13, 1, 0xf4f1ea);
    pc.polygon([{ x: base.x - 3, y: base.y - 6 }, { x: base.x + 4, y: base.y - 6 }, { x: base.x + 2, y: base.y - 30 }, { x: base.x - 1, y: base.y - 30 }], 0xf4f1ea);
    pc.rect(base.x + 2, base.y - 30, 1, 24, 0xcfcabd);
    pc.rect(base.x - 1, base.y - 35, 3, 5, 0xe8e4da).set(base.x, base.y - 36, 0xe8e4da);
  },
  bombo: (pc, base) => {
    pc.ellipse(base.x, base.y - 6, 6, 6, 0xe2453c).ellipse(base.x, base.y - 6, 4, 5, 0xf4f1ea);
    pc.line(base.x - 6, base.y - 6, base.x + 6, base.y - 6, 0x74acdf);
    pc.line(base.x + 5, base.y - 14, base.x + 9, base.y - 18, 0x8a6a48);
  },
  // Pirámide de Mayo: obelisco blanco con la estatua de la Libertad arriba, rodeado de rejas.
  piramide: (pc, base) => {
    centeredBox(pc, base, 0.8, 0.8, 4, tones(0xd5d0c4));
    centeredBox(pc, base, 0.45, 0.45, 18, { top: 0xffffff, left: 0xf4f1ea, right: 0xd9d4c8 }, 4);
    pc.polygon([{ x: base.x - 3, y: base.y - 23 }, { x: base.x + 4, y: base.y - 23 }, { x: base.x, y: base.y - 28 }], 0xf4f1ea);
    pc.rect(base.x - 1, base.y - 36, 3, 7, 0xe8e4da).rect(base.x - 2, base.y - 33, 1, 2, 0xe8e4da).set(base.x, base.y - 37, 0xe8e4da);
    pc.set(base.x - 2, base.y - 38, 0xf6c445);
    [-9, -5, 5, 9].forEach((dx) => pc.rect(base.x + dx, base.y - 3 + Math.abs(dx) / 3, 1, 4, 0x2c3344));
  },
  // Estatua ecuestre sobre pedestal (guiño al Belgrano de la plaza).
  statue: (pc, base) => {
    centeredBox(pc, base, 0.75, 0.6, 9, tones(0xb9b3a6));
    const top = { x: base.x, y: base.y - 15 };
    pc.rect(top.x - 6, top.y - 2, 11, 4, 0x4c6d5f).rect(top.x + 4, top.y - 5, 3, 4, 0x4c6d5f).rect(top.x + 6, top.y - 4, 2, 2, 0x4c6d5f);
    [-5, -3, 1, 3].forEach((dx) => pc.rect(top.x + dx, top.y + 2, 1, 4, 0x3e594d));
    pc.rect(top.x - 1, top.y - 8, 3, 6, 0x5a7d6e).rect(top.x - 1, top.y - 10, 3, 2, 0x5a7d6e);
    pc.rect(top.x + 2, top.y - 13, 1, 6, 0x3e594d).rect(top.x + 3, top.y - 13, 4, 3, 0x74acdf).set(top.x + 4, top.y - 12, 0xffffff);
  },
  palm: (pc, base) => {
    for (let i = 0; i < 26; i += 1) pc.rect(base.x + Math.round(Math.sin(i / 6) * 1.5), base.y - i, 2, 1, i % 3 ? 0x8b6a4a : 0x6d4c35);
    const crown = { x: base.x + 1, y: base.y - 27 };
    [[-11, 3], [-8, -4], [0, -7], [8, -4], [11, 3], [5, 6], [-5, 6]].forEach(([dx, dy]) => {
      pc.line(crown.x, crown.y, crown.x + dx, crown.y + dy, 0x3f8040).line(crown.x, crown.y - 1, crown.x + dx, crown.y + dy - 1, 0x5aa04d);
    });
    pc.ellipse(crown.x, crown.y + 1, 2, 2, 0x6d4c35);
  },
  fountain: (pc, base) => {
    pc.ellipse(base.x, base.y - 2, 12, 6, 0xbdb6a7).ellipse(base.x, base.y - 3, 10, 5, 0x4a8fd0).ellipse(base.x - 3, base.y - 4, 3, 1, 0xa8d8ff);
    pc.rect(base.x - 1, base.y - 12, 3, 9, 0xd5d0c4).ellipse(base.x, base.y - 12, 5, 2, 0xbdb6a7);
    pc.ellipse(base.x, base.y - 16, 1, 3, 0xa8d8ff, 200).set(base.x - 3, base.y - 13, 0xa8d8ff).set(base.x + 3, base.y - 13, 0xa8d8ff);
  },
  // Colectivo porteño: largo, con franja y ventanillas.
  bus: (pc, base) => {
    const body = centeredBox(pc, base, 1.5, 0.65, 14, { top: 0xf4f1ea, left: 0xf2b134, right: 0xd38f22 }, -2);
    for (let t = 0.12; t < 0.9; t += 0.16) {
      const p = onFace(body.west, body.south, t, 10);
      pc.rect(p.x - 1, p.y, 3, 3, 0x9fd4ff);
    }
    const stripe = [onFace(body.west, body.south, 0, 5), onFace(body.west, body.south, 1, 5)];
    pc.line(stripe[0].x, stripe[0].y, stripe[1].x, stripe[1].y, 0x3a8fd6);
    const front = onFace(body.south, body.east, 0.5, 9);
    pc.rect(front.x - 3, front.y, 6, 4, 0x9fd4ff);
    [0.2, 0.8].forEach((t) => {
      const w = onFace(body.west, body.south, t, -1);
      pc.ellipse(w.x, w.y, 2, 2, 0x2c2c34);
    });
  },
  // Taxi negro y amarillo.
  taxi: (pc, base) => {
    const body = centeredBox(pc, base, 0.95, 0.5, 5, { top: 0xf6c445, left: 0x2c2c34, right: 0x1f1f26 }, -1);
    centeredBox(pc, { x: base.x - 1, y: base.y - 5 }, 0.5, 0.42, 4, { top: 0xf6c445, left: 0x9fd4ff, right: 0x7fb4df }, -1);
    pc.rect(base.x - 2, base.y - 14, 3, 2, 0xf4f1ea);
    [0.2, 0.8].forEach((t) => {
      const w = onFace(body.west, body.south, t, -1);
      pc.ellipse(w.x, w.y, 2, 1, 0x14141a);
    });
  },
  column: (pc, base) => {
    centeredBox(pc, base, 0.55, 0.55, 3, tones(0xd5d0c4));
    pc.rect(base.x - 3, base.y - 28, 6, 25, 0xf4f1ea).rect(base.x + 1, base.y - 28, 2, 25, 0xd9d4c8).rect(base.x - 2, base.y - 28, 1, 25, 0xffffff);
    centeredBox(pc, { x: base.x, y: base.y - 28 }, 0.55, 0.55, 3, tones(0xe8e4da));
  },
  desk: (pc, base) => {
    const top = centeredBox(pc, base, 0.9, 0.55, 7, { top: 0x8e5f37, left: 0x6d4528, right: 0x5a3820 });
    pc.rect(top.south.x - 2, top.south.y - 12, 4, 3, 0xf4f1ea).set(top.south.x + 3, top.south.y - 13, 0x2c3344);
    pc.rect(base.x - 7, base.y - 13, 3, 2, 0x3a8fd6);
  },
  plant: (pc, base) => {
    centeredBox(pc, base, 0.35, 0.35, 5, tones(0xa0714c));
    [[-4, -12], [3, -14], [0, -17], [-2, -9], [4, -9]].forEach(([dx, dy]) => pc.ellipse(base.x + dx, base.y + dy, 3, 2, dx % 2 ? 0x4f9a49 : 0x3f8040));
  },
  flagpole: (pc, base) => {
    pc.rect(base.x, base.y - 34, 1, 34, 0x8e93a3).rect(base.x - 1, base.y - 2, 3, 2, 0x5a5f70);
    [0x74acdf, 0xffffff, 0x74acdf].forEach((color, i) => pc.rect(base.x + 1, base.y - 34 + i * 3, 11, 3, color));
    pc.set(base.x + 6, base.y - 31, 0xf6b40e);
  },
  // Kiosco de diarios de vereda.
  kiosk: (pc, base) => {
    const box = centeredBox(pc, base, 0.7, 0.7, 12, { top: 0x2f6b4f, left: 0x3f8a66, right: 0x2f6b4f });
    const front = onFace(box.west, box.south, 0.5, 8);
    pc.rect(front.x - 4, front.y, 8, 5, 0xf4f1ea).line(front.x - 3, front.y + 1, front.x + 2, front.y + 1, 0xe2453c).line(front.x - 3, front.y + 3, front.x + 3, front.y + 3, 0x6b6b75);
  },
  // Pila de lingotes (Banco Central).
  gold: (pc, base) => {
    const bar = (x: number, y: number): void => {
      pc.polygon([{ x: x - 4, y }, { x, y: y - 2 }, { x: x + 4, y }, { x, y: y + 2 }], 0xffd75e).rect(x - 4, y, 9, 2, 0xd8a52a).set(x - 1, y - 1, 0xfff2b0);
    };
    bar(base.x - 4, base.y - 3);
    bar(base.x + 4, base.y - 3);
    bar(base.x, base.y - 1);
    bar(base.x, base.y - 6);
  },
  // Olla popular sobre ladrillos y fuego, con el cucharón adentro (capítulo de la hiperinflación).
  olla: (pc, base) => {
    pc.rect(base.x - 9, base.y - 4, 5, 4, 0xa4553a).rect(base.x + 5, base.y - 4, 5, 4, 0x8c4630);
    [[-3, -3, 0xff8a2a], [0, -5, 0xffd23f], [3, -3, 0xff5a2a], [1, -2, 0xffe7a3], [-1, -4, 0xff8a2a]].forEach(([dx, dy, color]) => pc.set(base.x + dx, base.y + dy, color));
    pc.ellipse(base.x, base.y - 11, 11, 7, 0x8e93a3).ellipse(base.x - 3, base.y - 12, 6, 4, 0xaab0bf);
    pc.rect(base.x - 11, base.y - 14, 22, 2, 0xc9ced9);
    pc.ellipse(base.x, base.y - 16, 10, 3, 0x7a7f8f).ellipse(base.x, base.y - 16, 8, 2, 0xc8743a).set(base.x - 3, base.y - 16, 0xe2a15b).set(base.x + 2, base.y - 17, 0x6f9b3f);
    pc.line(base.x + 4, base.y - 16, base.x + 9, base.y - 27, 0x8a6a48).ellipse(base.x + 9, base.y - 28, 2, 1, 0x8a6a48);
    pc.rect(base.x - 13, base.y - 14, 2, 3, 0x5a5f70).rect(base.x + 12, base.y - 14, 2, 3, 0x5a5f70);
  },
  // Camión de etiquetas del Remarcador: rosa chillón, lleno de precios pegados.
  etiquetas: (pc, base) => {
    const body = centeredBox(pc, base, 1.1, 0.6, 13, { top: 0xffc2dc, left: 0xff6fa8, right: 0xd94f88 }, -2);
    centeredBox(pc, { x: base.x + 7, y: base.y + 2 }, 0.4, 0.55, 8, { top: 0xf4f1ea, left: 0x9fd4ff, right: 0x7fb4df }, -2);
    [0.15, 0.42, 0.7].forEach((t, i) => {
      const p = onFace(body.west, body.south, t, 6 + (i % 2) * 3);
      pc.rect(p.x - 2, p.y, 5, 3, 0xffd23f).set(p.x + 2, p.y + 1, 0xe2453c);
    });
    const side = onFace(body.south, body.east, 0.5, 8);
    pc.rect(side.x - 2, side.y, 4, 3, 0xffffff).set(side.x - 1, side.y + 1, 0xe2453c);
    [0.2, 0.8].forEach((t) => {
      const w = onFace(body.west, body.south, t, -1);
      pc.ellipse(w.x, w.y, 2, 2, 0x2c2c34);
    });
  },
  // Fardo redondo de pasto, acostado, con las vueltas del rollo a la vista (capítulo del campo).
  fardo: (pc, base) => {
    pc.ellipse(base.x, base.y - 7, 10, 7, 0xd8b45a).rect(base.x - 10, base.y - 9, 13, 6, 0xd8b45a);
    pc.ellipse(base.x + 3, base.y - 7, 6, 7, 0xe9cd7a).ellipse(base.x + 3, base.y - 7, 4, 5, 0xd2a84b).ellipse(base.x + 3, base.y - 7, 2, 2, 0xb8893a);
    [[-8, -11], [-5, -4], [-2, -12], [-7, -7]].forEach(([dx, dy]) => pc.set(base.x + dx, base.y + dy, 0xf3dc94));
    pc.line(base.x - 9, base.y - 13, base.x - 1, base.y - 13, 0xb8893a);
  },
  // Hospital público: guardia blanca con la cruz roja, el cartel y la ambulancia en la puerta.
  hospital: (pc, base) => {
    const box = centeredBox(pc, base, 1.3, 1.1, 24, { top: 0xe8e4da, left: 0xf4f1ea, right: 0xcfcabd });
    const front = onFace(box.west, box.south, 0.5, 18);
    pc.rect(front.x - 4, front.y - 2, 9, 3, 0xe2453c).rect(front.x - 1, front.y - 5, 3, 9, 0xe2453c);
    [0.2, 0.8].forEach((t) => {
      const w = onFace(box.west, box.south, t, 9);
      pc.rect(w.x - 2, w.y, 4, 3, 0x9fd4ff).set(w.x - 1, w.y, 0xdff1ff);
    });
    const door = onFace(box.west, box.south, 0.5, 1);
    pc.rect(door.x - 3, door.y - 8, 6, 8, 0x74acdf).rect(door.x - 3, door.y - 10, 6, 2, 0x2f6b9a);
    const side = onFace(box.south, box.east, 0.5, 14);
    pc.rect(side.x - 4, side.y, 8, 3, 0x2f6b9a).line(side.x - 3, side.y + 1, side.x + 2, side.y + 1, 0xf4f1ea);
    const top = { x: base.x, y: base.y - 24 - 9 };
    pc.rect(top.x, top.y - 9, 1, 9, 0x8e93a3);
    [0x74acdf, 0xffffff, 0x74acdf].forEach((color, i) => pc.rect(top.x + 1, top.y - 9 + i * 2, 7, 2, color));
  },
  // Silo de chapa con su techo de cono y la escalerita al costado.
  silo: (pc, base) => {
    pc.ellipse(base.x, base.y - 2, 9, 4, 0x8e93a3).rect(base.x - 9, base.y - 34, 18, 32, 0xc9ced9);
    pc.rect(base.x + 3, base.y - 34, 6, 32, 0xa8aebb).rect(base.x - 9, base.y - 34, 3, 32, 0xe4e8ef);
    [-28, -20, -12].forEach((dy) => pc.line(base.x - 9, base.y + dy, base.x + 8, base.y + dy, 0x9aa1b0));
    pc.polygon([{ x: base.x - 10, y: base.y - 34 }, { x: base.x + 10, y: base.y - 34 }, { x: base.x, y: base.y - 44 }], 0xaab0bf);
    pc.line(base.x, base.y - 44, base.x - 10, base.y - 34, 0xe4e8ef);
    pc.line(base.x - 12, base.y - 30, base.x - 12, base.y - 2, 0x6b6b75);
    for (let dy = -28; dy < -2; dy += 4) pc.set(base.x - 11, base.y + dy, 0x6b6b75);
    pc.rect(base.x - 3, base.y - 26, 5, 4, 0x79bd62).set(base.x - 1, base.y - 25, 0xf4f1ea);
  },
};

/** Props sueltos con su sombra; el ancla es el centro de la casilla. */
export function drawProp(kind: PropKind): IsoArt {
  const pc = new PixelCanvas(48, 56);
  const base = { x: 24, y: 48 };
  pc.ellipse(base.x, base.y, kind === 'bus' ? 16 : 8, kind === 'bus' ? 5 : 3, ink, 70);
  painters[kind](pc, base);
  pc.outline(ink);
  return { canvas: pc, anchor: base };
}
