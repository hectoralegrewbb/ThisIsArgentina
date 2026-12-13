import { at, band, block, column, cornice, doorOn, flag, ground, onRoof, plinth, quad, streetLamp, terrace, windowOn } from '../facadeKit';
import { isoBox } from '../mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from '../pixelCanvas';
import { blink, city, mix, roofOf, tinted, turret, type StructureSpec } from './structureKit';

const sand = { top: 0xd8c08a, left: 0xc9ad74, right: 0xa88f5c };

/** Fila de bolsas de arena a lo largo de una línea. */
function sandbags(pc: PixelCanvas, from: Vec, to: Vec, rows = 2): void {
  const steps = Math.max(1, Math.round(Math.abs(to.x - from.x) / 3));
  for (let r = 0; r < rows; r += 1) {
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const x = Math.round(from.x + (to.x - from.x) * t + (r % 2 ? 1 : 0));
      const y = Math.round(from.y + (to.y - from.y) * t - r * 2);
      pc.ellipse(x, y, 2, 1, i % 2 ? sand.left : sand.top).set(x - 1, y - 1, 0xeadbb0);
    }
  }
}

/** Escudito dorado con el color del bando adentro. */
function crest(pc: PixelCanvas, c: Vec, color: Rgb, gold: Rgb): void {
  pc.rect(c.x - 2, c.y - 3, 5, 5, gold).rect(c.x - 1, c.y - 2, 3, 3, color).set(c.x, c.y + 2, gold);
}

/** Derecha: hormigón, columnas, rejas y reflectores. */
export const derechaArt: Record<string, StructureSpec> = {
  /** Centro de Mando: comando neoclásico con columnata, frontón, escalinata y faroles. */
  base: {
    w: 2, d: 2, h: 30, extraTop: 14,
    draw(pc, north, look, frame) {
      const stone = tinted(city.stone, look.primary, 0.06);
      const b = block(pc, north, 2, 2, 17, stone);
      terrace(pc, b, 2, 2, city.slab, shade(stone.right, -0.1));
      plinth(pc, b.right, 3, shade(stone.right, -0.2));
      plinth(pc, b.left, 3, shade(stone.left, -0.2));
      // Escalinata: tres escalones claros con su contrahuella.
      for (let s = 0; s < 3; s += 1) {
        quad(pc, b.left, 9 - s, 23 + s, 2 - s, 3 - s, 0xf6f2e8, 1);
        quad(pc, b.left, 9 - s, 23 + s, 1 - s, 2 - s, shade(stone.left, -0.15), 1);
      }
      // Pórtico: sombra adentro, puerta del bando y columnas claras adelante.
      quad(pc, b.left, 9, 23, 3, 14, shade(stone.left, -0.4));
      doorOn(pc, b.left, 14, 4, 8, look.primary);
      for (let x = 9; x <= 21; x += 4) quad(pc, b.left, x, x + 2, 3, 14, 0xf6f2e8, 1);
      band(pc, b.left, 8, 24, 14, shade(stone.left, -0.2), 1, 1);
      band(pc, b.left, 8, 24, 15, 0xf6f2e8, 2, 1);
      [2, 26].forEach((x) => windowOn(pc, b.left, x, 5, 3, 7, 'reja', city.glassDark, 0xf6f2e8));
      for (let x = 3; x < 30; x += 5) windowOn(pc, b.right, x, 5, 2, 7, 'reja', city.glassDark, 0xe8e2d2);
      cornice(pc, b.right, 15, 0xf6f2e8);
      // Cuerpo central con frontón, escudo y cúpula.
      const mid = block(pc, onRoof(b, 0.45, 0.45), 1.1, 1.1, 8, stone);
      pc.polygon([at(mid.left, -1, 8, 1), at(mid.left, 18.6, 8, 1), at(mid.left, 8.8, 13, 1)], shade(stone.left, -0.1));
      band(pc, mid.left, -1, 19, 8, 0xf6f2e8, 1, 1);
      const c = at(mid.left, 8.8, 4);
      crest(pc, { x: Math.round(c.x), y: Math.round(c.y) }, look.primary, look.accent);
      windowOn(pc, mid.right, 4, 2, 2, 4, 'arco', city.glassDark, 0xe8e2d2);
      windowOn(pc, mid.right, 11, 2, 2, 4, 'arco', city.glassDark, 0xe8e2d2);
      const top = onRoof(mid, 0.55, 0.55);
      pc.ellipse(top.x, top.y - 2, 5, 3, shade(look.primary, -0.2)).ellipse(top.x - 1, top.y - 3, 3, 2, look.primary).set(top.x - 2, top.y - 4, mix(look.primary, 0xffffff, 0.5));
      flag(pc, { x: top.x, y: top.y - 4 }, 12, [look.primary, look.secondary, look.primary], frame, 9);
      [6, 26].forEach((x) => {
        const p = at(b.left, x, 0, 4);
        streetLamp(pc, { x: Math.round(p.x), y: Math.round(p.y) }, frame ? 0xfff1b8 : 0xf6c445, 12);
      });
    },
  },

  /** Bunker: bloque de hormigón con troneras, bolsas de arena alrededor y torreta arriba. */
  bunker: {
    w: 1, d: 1, h: 12, extraTop: 8,
    draw(pc, north, look, frame) {
      const concrete = tinted(city.concrete, 0x5a6b48, 0.2);
      const b = block(pc, { x: north.x, y: north.y + 1 }, 0.9, 0.9, 8, concrete);
      block(pc, onRoof(b, 0.12, 0.12), 0.66, 0.66, 2, { top: shade(concrete.top, 0.1), left: concrete.left, right: concrete.right });
      quad(pc, b.left, 3, 12, 4, 6, 0x15161d);
      quad(pc, b.right, 3, 12, 4, 6, 0x15161d);
      quad(pc, b.left, 0, 15, 7, 8, look.primary);
      quad(pc, b.right, 0, 15, 7, 8, shade(look.primary, -0.25));
      const gun = onRoof(b, 0.45, 0.45);
      turret(pc, gun, shade(look.primary, -0.35));
      blink(pc, { x: gun.x + 2, y: gun.y - 6 }, 0xe2453c, frame);
      sandbags(pc, ground(north, 0.02, 1.02), ground(north, 0.98, 1.02));
      sandbags(pc, ground(north, 1.02, 0.95), ground(north, 1.02, 0.1));
    },
  },

  /** Torre de Vigilancia: patas de hierro arriostradas, cabina con reflector que barre y torreta. */
  torreDeVigilancia: {
    w: 1, d: 1, h: 30, extraTop: 6,
    draw(pc, north, look, frame) {
      const iron = 0x3a4155;
      const feet = [ground(north, 0.2, 0.8), ground(north, 0.8, 0.8), ground(north, 0.8, 0.2), ground(north, 0.2, 0.2)];
      const tops = [ground(north, 0.3, 0.7), ground(north, 0.7, 0.7), ground(north, 0.7, 0.3), ground(north, 0.3, 0.3)].map((p) => ({ x: p.x, y: p.y - 20 }));
      [3, 0, 2, 1].forEach((i) => pc.line(feet[i].x, feet[i].y, tops[i].x, tops[i].y, i === 3 ? shade(iron, 0.2) : iron));
      for (let k = 0; k < 2; k += 1) {
        const y0 = (p: Vec): number => p.y - 1 - k * 10;
        pc.line(feet[0].x + k, y0(feet[0]), feet[1].x - k, y0(feet[1]) - 10, shade(iron, 0.25)).line(feet[1].x - k, y0(feet[1]), feet[0].x + k, y0(feet[0]) - 10, shade(iron, 0.25));
      }
      const cabin = block(pc, { x: tops[3].x, y: tops[3].y }, 0.5, 0.5, 6, tinted(city.white, look.primary, 0.1));
      quad(pc, cabin.left, 1, 7, 2, 5, city.glassDark);
      quad(pc, cabin.right, 1, 7, 2, 5, shade(city.glassDark, -0.2));
      const roof = block(pc, onRoof(cabin, -0.08, -0.08), 0.66, 0.66, 2, roofOf(look.primary));
      turret(pc, onRoof(roof, 0.33, 0.33));
      // Reflector: el haz barre de un lado al otro.
      const lamp = at(cabin.left, 2, 6, 1);
      const lx = Math.round(lamp.x);
      const ly = Math.round(lamp.y);
      pc.rect(lx - 2, ly - 1, 3, 2, 0xe9e8e4);
      const beam = frame ? [{ x: lx - 3, y: ly }, { x: lx - 12, y: ly + 8 }, { x: lx - 6, y: ly + 10 }] : [{ x: lx - 3, y: ly }, { x: lx - 4, y: ly + 11 }, { x: lx + 2, y: ly + 10 }];
      pc.polygon(beam, 0xfff6cf);
      // Escalera.
      for (let y = feet[1].y - 2; y > tops[1].y; y -= 2) pc.rect(feet[1].x + 1, y, 2, 1, shade(iron, 0.4));
      blink(pc, onRoof(roof, 0.6, 0.0), 0xe2453c, frame);
    },
  },

  /** Comisaría: edificio público con escudo, puerta del bando, rejas y faroles que titilan. */
  comisaria: {
    w: 1, d: 1, h: 18, extraTop: 12,
    draw(pc, north, look, frame) {
      const walls = tinted(city.white, look.primary, 0.05);
      const b = block(pc, north, 1, 1, 17, walls);
      terrace(pc, b, 1, 1, city.slab, shade(walls.right, -0.1));
      plinth(pc, b.left, 3, look.primary);
      plinth(pc, b.right, 3, shade(look.primary, -0.25));
      for (let x = 0; x < 16; x += 2) quad(pc, b.left, x, x + 1, 3, 4, x % 4 ? look.secondary : look.primary);
      doorOn(pc, b.left, 6, 4, 8, look.primary);
      crest(pc, { x: Math.round(at(b.left, 8, 12).x), y: Math.round(at(b.left, 8, 12).y) }, look.primary, look.accent);
      [2, 12].forEach((x) => windowOn(pc, b.left, x, 6, 2, 5, 'reja', city.glassDark, 0xf6f2e8));
      [3, 9].forEach((x) => windowOn(pc, b.right, x, 6, 3, 5, 'reja', city.glassDark, 0xe8e2d2));
      cornice(pc, b.left, 15, 0xf6f2e8);
      cornice(pc, b.right, 15, 0xe8e2d2);
      // Faroles azules a los lados de la puerta: se turnan como una sirena.
      [4, 12].forEach((x, i) => {
        const p = at(b.left, x, 9, 1);
        pc.rect(Math.round(p.x), Math.round(p.y), 1, 2, city.iron);
        pc.rect(Math.round(p.x) - 1, Math.round(p.y) - 2, 3, 2, (i + frame) % 2 ? mix(look.primary, 0xffffff, 0.5) : shade(look.primary, -0.2));
      });
      flag(pc, onRoof(b, 0.3, 0.3), 10, [look.primary, look.secondary, look.primary], frame, 7);
      const ant = onRoof(b, 0.8, 0.5);
      pc.rect(ant.x, ant.y - 9, 1, 9, city.steel);
      blink(pc, { x: ant.x, y: ant.y - 10 }, 0xe2453c, 1 - frame);
      isoBox(pc, { x: ground(north, 1.1, 0.2).x, y: ground(north, 1.1, 0.2).y - 2 }, 0.12, 0.12, 2, roofOf(0x8d8a83));
      column(pc, b.right, 14, 0, 2, 0x5a5f6e);
    },
  },
};
