import { at, awning, block, bunting, column, cornice, doorOn, flag, graffiti, ground, onRoof, plinth, quad, terrace, windowOn, type Face } from '../facadeKit';
import { shade, type PixelCanvas, type Rgb, type Vec } from '../pixelCanvas';
import { blink, city, type StructureSpec } from './structureKit';

/** Pantalla LED con ecualizador que salta entre cuadros. */
function ledScreen(pc: PixelCanvas, face: Face, x0: number, x1: number, lo: number, hi: number, colors: [Rgb, Rgb], frame: number): void {
  quad(pc, face, x0 - 1, x1 + 1, lo - 1, hi + 1, 0x2c2f3a, 1);
  quad(pc, face, x0, x1, lo, hi, 0x101320, 1);
  for (let x = x0 + 1; x < x1 - 1; x += 2) {
    const level = 1 + ((x * 7 + frame * 5) % (hi - lo - 2));
    for (let y = 0; y < level; y += 1) {
      const p = at(face, x, lo + 1 + y, 1);
      pc.set(Math.round(p.x), Math.round(p.y), y > level - 2 ? colors[1] : colors[0]);
    }
  }
}

/** Antena parabólica mirando al cielo. */
function dish(pc: PixelCanvas, c: Vec, r: number): void {
  pc.rect(c.x, c.y - 3, 1, 3, city.steel);
  pc.ellipse(c.x, c.y - 3 - r, r, Math.max(1, r - 1), 0xdedad0).ellipse(c.x + 1, c.y - 3 - r, Math.max(1, r - 2), Math.max(1, r - 3), 0xbfbab0);
  pc.set(c.x - 1, c.y - 3 - r - 2, city.steel);
}

/** Mástil reticulado con tramos de dos colores. */
function lattice(pc: PixelCanvas, base: Vec, height: number, colors: [Rgb, Rgb], spread = 3): void {
  for (let y = 0; y < height; y += 1) {
    const half = Math.max(1, Math.round(spread * (1 - y / height)));
    const color = Math.floor(y / 4) % 2 ? colors[1] : colors[0];
    pc.set(base.x - half, base.y - y, color).set(base.x + half, base.y - y, color);
    if (y % 4 === 0) pc.line(base.x - half, base.y - y, base.x + half, base.y - y, color);
    if (y % 4 === 2) pc.set(base.x, base.y - y, color);
  }
}

/** K: estudios de tele, antenas y pantallas que nunca se apagan. */
export const kArt: Record<string, StructureSpec> = {
  /** Centro de Mando: canal de tele con pantalla gigante, parabólica y antena con luz. */
  base: {
    w: 2, d: 2, h: 24, extraTop: 20,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 2, 2, 17, city.white);
      terrace(pc, b, 2, 2, city.slab, shade(city.white.right, -0.1));
      plinth(pc, b.left, 3, look.primary);
      plinth(pc, b.right, 3, shade(look.primary, -0.25));
      quad(pc, b.left, 9, 23, 0, 7, city.glass);
      for (let x = 9; x <= 23; x += 3) column(pc, b.left, x, 0, 7, 0xf4f1ea);
      doorOn(pc, b.left, 14, 4, 6, shade(city.glass, -0.2));
      quad(pc, b.left, 8, 24, 8, 10, look.primary, 1);
      quad(pc, b.left, 10, 22, 8, 9, look.accent, 1);
      [2, 27].forEach((x) => windowOn(pc, b.left, x, 4, 2, 9, 'plain', city.glass, 0xf4f1ea));
      ledScreen(pc, b.right, 3, 29, 4, 15, [look.primary, look.accent], frame);
      cornice(pc, b.left, 15, 0xf4f1ea);
      // Piso de arriba: estudio vidriado con el logo del bando.
      const studio = block(pc, onRoof(b, 0.25, 0.25), 1.2, 1.2, 7, city.white);
      quad(pc, studio.left, 1, 18, 2, 5, city.glass);
      quad(pc, studio.right, 1, 18, 2, 5, city.glassDark);
      quad(pc, studio.left, 0, 19, 6, 7, look.primary);
      quad(pc, studio.right, 0, 19, 6, 7, shade(look.primary, -0.25));
      dish(pc, onRoof(studio, 0.5, 0.5), 4);
      dish(pc, onRoof(b, 0.4, 1.65), 3);
      const mast = onRoof(b, 1.6, 0.45);
      lattice(pc, mast, 22, [0xe2453c, 0xf4f1ea]);
      blink(pc, { x: mast.x, y: mast.y - 23 }, 0xe2453c, frame);
      flag(pc, onRoof(b, 0.3, 0.3), 12, [look.primary, look.secondary, look.primary], frame, 8);
    },
  },

  /** Centro de Comunicación: local con marquesina luminosa que corre y parabólica en el techo. */
  centroDeComunicacion: {
    w: 1, d: 1, h: 15, extraTop: 12,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 1, 14, city.cream);
      terrace(pc, b, 1, 1, city.slab, shade(city.cream.right, -0.1));
      plinth(pc, b.left, 2, look.primary);
      quad(pc, b.left, 1, 9, 2, 7, city.glass);
      column(pc, b.left, 5, 2, 7, city.frame);
      doorOn(pc, b.left, 11, 3, 7, shade(city.glass, -0.25));
      // Marquesina: lucecitas que avanzan.
      quad(pc, b.left, 0, 16, 9, 12, 0x15161d, 1);
      for (let x = 1; x < 16; x += 1) {
        if ((x + frame) % 3 === 0) continue;
        const p = at(b.left, x, 10 + (x % 2), 1);
        pc.set(Math.round(p.x), Math.round(p.y), x % 5 === 0 ? look.accent : look.primary);
      }
      windowOn(pc, b.right, 3, 4, 2, 5, 'persiana', city.glassDark, city.frame);
      quad(pc, b.right, 8, 14, 3, 10, look.primary);
      quad(pc, b.right, 10, 12, 5, 8, look.accent);
      dish(pc, onRoof(b, 0.4, 0.5), 4);
      const ant = onRoof(b, 0.85, 0.2);
      pc.rect(ant.x, ant.y - 8, 1, 8, city.steel);
      blink(pc, { x: ant.x, y: ant.y - 9 }, 0xe2453c, frame);
    },
  },

  /** Antena Repetidora: mástil reticulado del bando con platos y luz de balizamiento. */
  antenaRepetidora: {
    w: 1, d: 1, h: 34, extraTop: 4,
    draw(pc, north, look, frame) {
      const hut = block(pc, { x: north.x, y: north.y + 4 }, 0.55, 0.55, 5, city.concrete);
      doorOn(pc, hut.left, 3, 2, 4, city.steel);
      const base = ground(north, 0.62, 0.62);
      lattice(pc, base, 30, [look.primary, look.secondary], 4);
      [[-4, 20, 2], [4, 14, 3], [-3, 9, 2]].forEach(([dx, dy, r]) => {
        const c = { x: base.x + dx, y: base.y - dy };
        pc.ellipse(c.x, c.y, r, r, 0xdedad0).set(c.x + Math.sign(dx), c.y, 0xa9a59b);
      });
      blink(pc, { x: base.x, y: base.y - 31 }, 0xe2453c, frame);
      blink(pc, { x: base.x, y: base.y - 16 }, look.accent, 1 - frame);
    },
  },

  /** Local de la Juventud: local con mural, toldo del bando, parlante con música y banderines. */
  localDeLaJuventud: {
    w: 1, d: 1, h: 13, extraTop: 8,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 0.7, 12, city.white);
      quad(pc, b.left, 1, 10, 2, 7, city.glass);
      doorOn(pc, b.left, 11, 3, 7, look.primary);
      awning(pc, b.left, 0, 16, 9, [look.primary, look.secondary], 3, frame);
      // Mural: franjas del bando y un sol.
      quad(pc, b.right, 0, 11, 2, 11, look.primary);
      quad(pc, b.right, 0, 11, 5, 8, look.secondary);
      const sun = at(b.right, 5, 6.5);
      pc.ellipse(Math.round(sun.x), Math.round(sun.y), 1, 1, look.accent);
      graffiti(pc, b.right, 1, 10, 9, [look.accent, 0xf4f1ea], 4);
      // Parlante con notitas que saltan.
      const spk = ground(north, 0.45, 1.05);
      pc.rect(spk.x - 2, spk.y - 6, 5, 6, 0x2c2f3a).ellipse(spk.x, spk.y - 2, 1, 1, 0x6b7180).set(spk.x, spk.y - 5, 0x6b7180);
      const notes = frame ? [[4, -8], [7, -11]] : [[5, -10], [8, -9]];
      notes.forEach(([dx, dy]) => pc.rect(spk.x + dx, spk.y + dy, 1, 3, look.primary).set(spk.x + dx - 1, spk.y + dy + 2, look.primary));
      bunting(pc, { x: b.west.x + 1, y: b.west.y - 12 }, { x: b.south.x, y: b.south.y - 12 }, [look.primary, look.secondary, look.accent]);
      flag(pc, onRoof(b, 0.7, 0.3), 7, [look.primary, look.secondary, look.primary], frame, 6);
    },
  },
};

