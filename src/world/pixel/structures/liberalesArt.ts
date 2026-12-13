import { at, awning, band, block, column, doorOn, flag, ground, onRoof, plant, quad, type Face } from '../facadeKit';
import { shade, type PixelCanvas, type Rgb } from '../pixelCanvas';
import { blink, city, mix, roofOf, turret, type StructureSpec } from './structureKit';

/** Muro cortina: vidrio con parantes cada 3 px y losas cada 4. */
function curtainWall(pc: PixelCanvas, face: Face, lo: number, hi: number, glass: Rgb, frame: Rgb): void {
  const len = face.b.x - face.a.x;
  quad(pc, face, 0, len, lo, hi, glass);
  for (let x = 0; x <= len; x += 3) column(pc, face, x, lo, hi, frame);
  for (let y = lo + 4; y < hi; y += 4) band(pc, face, 0, len, y, frame);
  for (let x = 1; x < len; x += 6) column(pc, face, x, hi - 3, hi - 1, shade(glass, 0.45));
}

/** Flechita de gráfico que sube, el logo de todo lo que cotiza. */
function upArrow(pc: PixelCanvas, x: number, y: number, color: Rgb): void {
  pc.line(x, y + 5, x + 3, y + 2, color).line(x + 3, y + 2, x + 5, y + 4, color).line(x + 5, y + 4, x + 8, y, color);
  pc.rect(x + 6, y, 3, 1, color).rect(x + 8, y, 1, 3, color);
}

/** Liberales: vidrio espejado, pizarras de cotizaciones y seguridad privada. */
export const liberalesArt: Record<string, StructureSpec> = {
  /** Centro de Mando: torre corporativa vidriada sobre un basamento de piedra con canteros. */
  base: {
    w: 2, d: 2, h: 34, extraTop: 10,
    draw(pc, north, look, frame) {
      const glass = mix(city.glass, look.primary, 0.35);
      const podium = block(pc, north, 2, 2, 6, city.stone);
      quad(pc, podium.left, 10, 22, 0, 5, shade(glass, -0.2));
      for (let x = 10; x <= 22; x += 3) column(pc, podium.left, x, 0, 5, 0xeeeae0);
      quad(pc, podium.right, 4, 28, 1, 5, shade(glass, -0.35));
      const tower = block(pc, onRoof(podium, 0.3, 0.3), 1.4, 1.4, 28, { top: shade(glass, 0.3), left: glass, right: shade(glass, -0.25) });
      curtainWall(pc, tower.left, 0, 27, glass, 0xe8f1ee);
      curtainWall(pc, tower.right, 0, 27, shade(glass, -0.25), 0xc9d6d2);
      const crown = block(pc, onRoof(tower, 0.1, 0.1), 1.2, 1.2, 3, roofOf(look.secondary));
      quad(pc, crown.left, 2, 17, 0, 2, look.primary);
      const logo = at(tower.right, 6, 24, 1);
      pc.rect(Math.round(logo.x) - 1, Math.round(logo.y) - 1, 12, 8, look.secondary);
      upArrow(pc, Math.round(logo.x), Math.round(logo.y), look.primary);
      const mast = onRoof(crown, 0.6, 0.6);
      pc.rect(mast.x, mast.y - 9, 1, 9, city.steel);
      blink(pc, { x: mast.x, y: mast.y - 10 }, 0xe2453c, frame);
      [0.3, 1.7].forEach((u) => plant(pc, onRoof(podium, u, 0.2)));
      [0.2, 1.75].forEach((v) => plant(pc, onRoof(podium, 0.2, v)));
      flag(pc, ground(north, 0.9, 2.15), 13, [look.primary, look.secondary, look.accent], frame, 7);
    },
  },

  /** Fondo de Inversión: cubo vidriado con el cartel de cotizaciones que corre. */
  fondoDeInversion: {
    w: 1, d: 1, h: 22, extraTop: 14,
    draw(pc, north, look, frame) {
      const glass = mix(city.glassDark, look.primary, 0.3);
      const b = block(pc, north, 1, 1, 21, { top: 0xd9dde3, left: glass, right: shade(glass, -0.25) });
      curtainWall(pc, b.left, 4, 21, glass, 0xe8f1ee);
      curtainWall(pc, b.right, 4, 21, shade(glass, -0.25), 0xc9d6d2);
      quad(pc, b.left, 0, 16, 0, 4, 0x8d8a83);
      doorOn(pc, b.left, 6, 4, 4, shade(glass, 0.2));
      // Cartel que corre: lucecitas verdes y rojas que avanzan un paso por cuadro.
      quad(pc, b.right, 0, 16, 13, 16, 0x15161d, 1);
      for (let x = 1; x < 16; x += 2) {
        const up = (x + frame * 2) % 6 < 3;
        const p = at(b.right, x, 14, 1);
        pc.set(Math.round(p.x), Math.round(p.y), up ? 0x5ad15a : 0xe2453c);
      }
      const sign = onRoof(b, 0.5, 0.5);
      pc.rect(sign.x - 5, sign.y - 11, 1, 8, city.steel).rect(sign.x + 5, sign.y - 11, 1, 8, city.steel);
      pc.rect(sign.x - 6, sign.y - 16, 13, 7, look.secondary);
      upArrow(pc, sign.x - 4, sign.y - 15, look.primary);
      blink(pc, { x: sign.x + 6, y: sign.y - 17 }, look.accent, frame);
    },
  },

  /** Casa de Cambio: local angosto con vidriera, toldo y la pizarra de cotizaciones titilando. */
  casaDeCambio: {
    w: 1, d: 1, h: 13, extraTop: 8,
    draw(pc, north, look, frame) {
      const b = block(pc, north, 1, 0.65, 12, city.white);
      quad(pc, b.left, 0, 16, 0, 2, 0x3a3d4a);
      quad(pc, b.left, 1, 10, 2, 8, city.glass);
      column(pc, b.left, 5, 2, 8, city.frame);
      [2, 6, 8].forEach((x) => quad(pc, b.left, x, x + 1, 3, 5, x === 6 ? look.accent : 0xf6c445));
      doorOn(pc, b.left, 11, 3, 8, shade(city.glass, -0.25));
      awning(pc, b.left, 0, 16, 10, [look.primary, look.secondary], 3, frame);
      // Pizarra de cotizaciones: compra y venta que cambian solas.
      quad(pc, b.right, 2, 9, 3, 10, 0x15161d);
      for (let row = 0; row < 3; row += 1) {
        for (let x = 3; x < 9; x += 2) {
          const p = at(b.right, x, 4 + row * 2);
          const rising = (row + x + frame) % 3 !== 0;
          pc.set(Math.round(p.x), Math.round(p.y), rising ? 0x5ad15a : 0xe2453c);
        }
      }
      // Cartel colgante con la moneda dorada.
      const hang = at(b.left, 1, 12, 2);
      pc.rect(Math.round(hang.x) - 3, Math.round(hang.y), 1, 2, city.iron).rect(Math.round(hang.x) - 5, Math.round(hang.y) + 2, 5, 5, look.primary);
      pc.ellipse(Math.round(hang.x) - 3, Math.round(hang.y) + 4, 1, 1, 0xf6c445);
      plant(pc, ground(north, 0.95, 0.75));
    },
  },

  /** Garita de Seguridad: cabina vidriada sobre base, barrera a rayas, cámara y torreta. */
  garitaDeSeguridad: {
    w: 1, d: 1, h: 20, extraTop: 6,
    draw(pc, north, look, frame) {
      const base = block(pc, { x: north.x, y: north.y + 3 }, 0.8, 0.8, 4, city.concrete);
      const booth = block(pc, onRoof(base, 0.12, 0.12), 0.55, 0.55, 11, city.white);
      quad(pc, booth.left, 1, 8, 4, 9, city.glass);
      quad(pc, booth.right, 1, 8, 4, 9, city.glassDark);
      quad(pc, booth.left, 0, 9, 0, 2, look.primary);
      quad(pc, booth.right, 0, 9, 0, 2, shade(look.primary, -0.2));
      const cap = block(pc, onRoof(booth, -0.05, -0.05), 0.65, 0.65, 2, roofOf(look.primary));
      turret(pc, onRoof(cap, 0.3, 0.3));
      blink(pc, onRoof(cap, 0.6, 0.05), look.accent, frame);
      // Barrera: brazo a rayas rojas y blancas.
      const pivot = ground(north, 0.1, 1.0);
      for (let i = 0; i < 16; i += 1) pc.set(pivot.x + 2 + i, pivot.y - 6 + Math.round(i * 0.5), Math.floor(i / 2) % 2 ? 0xffffff : 0xe2453c);
      pc.rect(pivot.x, pivot.y - 7, 3, 7, 0x3a3d4a);
      // Cámara de seguridad en su poste.
      const pole = ground(north, 0.95, 0.1);
      pc.rect(pole.x, pole.y - 14, 1, 14, city.steel).rect(pole.x - 4, pole.y - 15, 5, 2, 0xe9e8e4).set(pole.x - 4, pole.y - 14, 0x15161d);
      blink(pc, { x: pole.x - 1, y: pole.y - 16 }, 0xe2453c, 1 - frame);
    },
  },
};
