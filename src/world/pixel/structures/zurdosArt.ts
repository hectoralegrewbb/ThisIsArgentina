import {
  band, block, bricks, clothesline, doorOn, flag, graffiti, ground, onRoof, parrilla, plant, quad, smoke, terrace, windowOn,
} from '../facadeKit';
import { isoBox } from '../mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from '../pixelCanvas';
import { city, type StructureSpec } from './structureKit';

const tire = (pc: PixelCanvas, c: Vec): void => {
  pc.ellipse(c.x, c.y, 4, 2, 0x2a2a31).ellipse(c.x, c.y - 1, 2, 1, 0x15161d).set(c.x - 3, c.y - 1, 0x4a4a55);
};

/** Tacho con fuego (2 cuadros). */
const fireBarrel = (pc: PixelCanvas, base: Vec, frame: number): void => {
  pc.rect(base.x - 2, base.y - 5, 5, 5, 0x5a5f72).rect(base.x - 2, base.y - 3, 5, 1, 0x3a3d4a);
  const flames: Array<[number, number, Rgb]> = frame
    ? [[-1, -6, 0xff8a2a], [0, -7, 0xffd23f], [1, -6, 0xff5a2a], [0, -8, 0xff8a2a]]
    : [[-1, -6, 0xffd23f], [0, -7, 0xff8a2a], [1, -7, 0xffd23f], [1, -8, 0xff5a2a]];
  flames.forEach(([dx, dy, color]) => pc.set(base.x + dx, base.y + dy, color));
  pc.set(base.x, base.y - 10 - frame, 0x6b6b75);
};

/** Zurdos: fábrica recuperada, PH de ladrillo, olla bajo lona y el piquete de cubiertas. */
export const zurdosArt: Record<string, StructureSpec> = {
  /** Centro de Mando: fábrica recuperada con techo de dientes de sierra, portón y pasacalle. */
  base: {
    w: 2, d: 2, h: 16, extraTop: 22,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 2, 2, 15, { top: 0x9aa0a8, left: city.brick, right: shade(city.brick, -0.2) });
      bricks(pc, b.left, 0, 15, city.brick, city.joint);
      bricks(pc, b.right, 0, 15, shade(city.brick, -0.2), shade(city.joint, -0.2));
      // Portón enrollable y ventanales altos de fábrica.
      quad(pc, b.left, 11, 23, 0, 9, 0x8a909c);
      for (let y = 1; y < 9; y += 2) band(pc, b.left, 11, 23, y, 0x6b7180);
      for (let x = 2; x < 31; x += 4) windowOn(pc, b.left, x, 11, 2, 2, 'plain', city.glass, 0xd9d4c8);
      graffiti(pc, b.left, 2, 5, 8, [look.primary, look.accent], 3);
      graffiti(pc, b.left, 24, 4, 7, [look.accent, look.primary], 5);
      // Pasacalle del bando.
      quad(pc, b.right, 3, 29, 8, 13, look.primary, 1);
      quad(pc, b.right, 3, 29, 8, 9, look.secondary, 1);
      quad(pc, b.right, 14, 18, 10, 12, look.accent, 1);
      for (let x = 4; x < 29; x += 6) windowOn(pc, b.right, x, 2, 3, 4, 'reja', city.glassDark, 0xc9c2b2);
      // Techo en dientes de sierra.
      for (let k = 0; k < 4; k += 1) {
        const u = 0.15 + k * 0.45;
        const lift = (p: Vec, h: number): Vec => ({ x: p.x, y: p.y - h });
        pc.polygon([onRoof(b, u, 0.1), onRoof(b, u, 1.9), lift(onRoof(b, u + 0.4, 1.9), 5), lift(onRoof(b, u + 0.4, 0.1), 5)], k % 2 ? 0x9aa0a8 : 0xaab0b8);
        pc.polygon([onRoof(b, u + 0.4, 0.1), onRoof(b, u + 0.4, 1.9), lift(onRoof(b, u + 0.4, 1.9), 5), lift(onRoof(b, u + 0.4, 0.1), 5)], city.glass);
        pc.line(onRoof(b, u + 0.4, 0.1).x, onRoof(b, u + 0.4, 0.1).y - 5, onRoof(b, u + 0.4, 1.9).x, onRoof(b, u + 0.4, 1.9).y - 5, 0xd9dde3);
      }
      const stack = onRoof(b, 1.75, 0.25);
      pc.rect(stack.x - 2, stack.y - 16, 4, 16, city.brick).rect(stack.x + 1, stack.y - 16, 1, 16, city.joint).rect(stack.x - 2, stack.y - 16, 4, 1, 0x3a3d4a);
      smoke(pc, { x: stack.x, y: stack.y - 17 }, frame, 0xb9bcc2);
      flag(pc, onRoof(b, 0.2, 1.6), 12, [look.primary, look.primary, look.accent], frame, 8);
      tire(pc, ground(north, 2.15, 0.6));
      tire(pc, ground(north, 2.2, 0.85));
      tire(pc, { x: ground(north, 2.15, 0.6).x, y: ground(north, 2.15, 0.6).y - 3 });
      fireBarrel(pc, ground(north, 0.3, 2.2), frame);
    },
  },

  /** Centro Social: PH de ladrillo con escalera afuera, terraza con ropa tendida y parrilla. */
  centroSocial: {
    w: 1, d: 1, h: 18, extraTop: 8,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 1, 9, { top: 0xc9c2b2, left: city.brick, right: shade(city.brick, -0.2) });
      bricks(pc, b.left, 0, 9, city.brick, city.joint);
      bricks(pc, b.right, 0, 9, shade(city.brick, -0.2), shade(city.joint, -0.2));
      terrace(pc, b, 1, 1, city.tile, 0xd3c19c);
      doorOn(pc, b.left, 3, 3, 7, city.wood);
      windowOn(pc, b.left, 10, 3, 3, 4, 'reja', city.glassDark, city.frame);
      // Escalera de material pegada al costado.
      for (let s = 0; s < 8; s += 1) quad(pc, b.right, 2 + s, 4 + s, s, s + 1, 0xd9d1bf, 2);
      graffiti(pc, b.right, 6, 4, 8, [look.primary, look.accent], 7);
      const up = block(pc, { x: onRoof(b, 0.05, 0.05).x, y: onRoof(b, 0.05, 0.05).y }, 0.5, 0.55, 8, city.cream);
      windowOn(pc, up.left, 3, 3, 2, 3, 'persiana', city.glass, city.frame);
      quad(pc, up.right, 1, 7, 2, 7, look.primary);
      quad(pc, up.right, 3, 5, 3, 6, look.accent);
      clothesline(pc, onRoof(b, 0.6, 0.2), onRoof(b, 0.95, 0.75), [look.primary, 0xf4f1ea, look.accent, 0x5fb4e8], frame);
      parrilla(pc, onRoof(b, 0.35, 0.85), frame);
      plant(pc, ground(north, 0.15, 1.12));
    },
  },

  /** Olla Popular: gazebo de lona del bando con la olla gigante al fuego y cajones de verdura. */
  ollaPopular: {
    w: 1, d: 1, h: 16, extraTop: 4,
    draw(pc, north, look, frame) {
      const g = (u: number, v: number, up = 0): Vec => ({ x: ground(north, u, v).x, y: ground(north, u, v).y - up });
      [[0.25, 0.7], [0.32, 0.82]].forEach(([u, v]) => isoBox(pc, g(u, v, 3), 0.18, 0.18, 3, { top: 0xb9824f, left: 0x9a6a3e, right: 0x825834 }));
      pc.set(g(0.3, 0.72, 4).x, g(0.3, 0.72, 4).y, 0xe2453c).set(g(0.36, 0.84, 4).x, g(0.36, 0.84, 4).y, 0x6fbf5a);
      const pot = g(0.55, 0.5);
      pc.rect(pot.x - 6, pot.y - 2, 3, 2, city.brick).rect(pot.x + 4, pot.y - 2, 3, 2, shade(city.brick, -0.2));
      pc.set(pot.x - 1, pot.y - 1, frame ? 0xff8a2a : 0xffd23f).set(pot.x + 1, pot.y - 1, frame ? 0xffd23f : 0xff8a2a).set(pot.x, pot.y - 2, 0xff5a2a);
      pc.ellipse(pot.x, pot.y - 6, 6, 4, 0x8e93a3).ellipse(pot.x - 2, pot.y - 7, 3, 2, 0xaab0bf).rect(pot.x - 6, pot.y - 9, 13, 1, 0xc9ced9);
      pc.line(pot.x + 2, pot.y - 9, pot.x + 5, pot.y - 13, 0x6b4429);
      smoke(pc, { x: pot.x - 1, y: pot.y - 10 }, frame);
      const corners = [g(0.08, 0.92, 11), g(0.92, 0.92, 11), g(0.92, 0.08, 11)];
      corners.forEach((p) => pc.rect(p.x, p.y, 1, 11, 0x6b6b75));
      const apex = g(0.5, 0.5, 17);
      pc.polygon([corners[0], corners[1], apex], look.primary);
      pc.polygon([corners[1], corners[2], apex], shade(look.primary, -0.25));
      pc.line(corners[0].x, corners[0].y, corners[1].x, corners[1].y, look.accent).line(corners[1].x, corners[1].y, corners[2].x, corners[2].y, shade(look.accent, -0.2));
      flag(pc, { x: apex.x, y: apex.y + 1 }, 5, [look.accent, look.primary], frame, 5);
    },
  },

  /** Piquete Fijo: torre de cubiertas y pallets con gomera arriba y el tacho prendido. */
  piqueteFijo: {
    w: 1, d: 1, h: 24, extraTop: 4,
    draw(pc, north, look, frame) {
      const c = ground(north, 0.5, 0.5);
      for (let t = 0; t < 6; t += 1) tire(pc, { x: c.x + (t % 2 ? 1 : 0), y: c.y - 1 - t * 3 });
      const top = { x: c.x, y: c.y - 19 };
      isoBox(pc, { x: top.x, y: top.y - 4 }, 0.55, 0.55, 2, { top: 0xc9a06a, left: 0xa07a4a, right: 0x86653d });
      const deck = { x: top.x, y: top.y + 1 };
      pc.rect(deck.x - 4, deck.y - 4, 2, 2, 0x8a8378).rect(deck.x - 2, deck.y - 5, 2, 2, 0x9c958a);
      pc.line(deck.x + 2, deck.y - 3, deck.x + 2, deck.y - 8, 0x6b4429).line(deck.x + 2, deck.y - 8, deck.x, deck.y - 11, 0x6b4429).line(deck.x + 2, deck.y - 8, deck.x + 4, deck.y - 11, 0x6b4429);
      pc.set(deck.x + 2, deck.y - 10, 0xd9a066);
      flag(pc, { x: deck.x - 4, y: deck.y - 3 }, 9, [look.primary, look.accent], frame, 6);
      [[0.15, 0.7], [0.75, 0.2]].forEach(([u, v]) => isoBox(pc, ground(north, u, v), 0.28, 0.28, 2, { top: 0xc9a06a, left: 0xa07a4a, right: 0x86653d }));
      fireBarrel(pc, ground(north, 0.85, 0.85), frame);
    },
  },
};

