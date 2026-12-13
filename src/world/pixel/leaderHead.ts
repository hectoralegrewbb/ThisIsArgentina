import type { LeaderLook } from './leaderLooks';
import { ink } from './factionLooks';
import { PixelCanvas, shade } from './pixelCanvas';

/** Cabeza grande del retrato: centro y radios (el cuerpo cuelga abajo, chiquito). */
export const head = { x: 16, y: 12, r: 8 };

const cream = 0xf4f1ea;
const mouthDark = 0x5a1a1a;
const lipRed = 0xc8283c;
const blush = 0xff8a8a;

/** ¿El píxel cae dentro de la cabeza agrandada `grow` píxeles? */
export function inHead(x: number, y: number, grow = 0, center = head): boolean {
  const r = center.r + grow + 0.5;
  const dx = (x - center.x) / r;
  const dy = (y - center.y) / r;
  return dx * dx + dy * dy <= 1;
}

function fill(pc: PixelCanvas, test: (x: number, y: number) => boolean, color: number): void {
  for (let y = 0; y < pc.height; y += 1) for (let x = 0; x < pc.width; x += 1) if (test(x, y)) pc.set(x, y, color);
}

/** Pelo que va detrás de la cabeza (melenas largas, cola de caballo, la melena despeinada). */
export function drawBackHair(pc: PixelCanvas, look: LeaderLook): void {
  const c = look.hairColor;
  const dark = shade(c, -0.25);
  switch (look.hair) {
    case 'long':
      pc.rect(6, 8, 3, 14, c).rect(24, 8, 3, 14, c).rect(7, 22, 2, 1, dark).rect(24, 22, 2, 1, dark);
      break;
    case 'longVolume':
      pc.ellipse(16, 12, 11, 10, c).rect(5, 12, 5, 15, c).rect(23, 12, 5, 15, c);
      pc.line(6, 14, 6, 25, dark).line(26, 14, 26, 25, dark);
      break;
    case 'ponytail':
      pc.rect(23, 5, 4, 3, c).rect(25, 8, 3, 9, c).rect(26, 17, 2, 2, c).set(26, 10, dark).set(26, 13, dark);
      pc.rect(23, 6, 2, 2, look.hat ? cream : dark);
      break;
    case 'bob':
      pc.rect(6, 7, 4, 13, c).rect(23, 7, 4, 13, c).rect(5, 18, 2, 2, c).rect(26, 18, 2, 2, c);
      break;
    case 'mane':
      pc.ellipse(16, 10, 12, 10, c);
      // Mechones que se escapan para todos lados, pegados a la melena.
      [[6, 3], [11, 1], [17, 0], [23, 1], [27, 4], [4, 9], [28, 9], [4, 15], [28, 15], [6, 19], [26, 19]].forEach(([x, y]) => pc.ellipse(x, y, 2, 2, c));
      [[7, 4], [13, 2], [20, 2], [26, 5], [5, 14], [27, 14]].forEach(([x, y]) => pc.set(x, y, dark));
      break;
    case 'bun':
      pc.ellipse(16, 3, 5, 3, c).line(12, 2, 20, 2, shade(c, 0.3)).set(16, 5, dark);
      break;
    default:
      break;
  }
}

/** Cara: piel con volumen, orejas, cachetes, ojos, cejas, nariz y boca. */
export function drawFace(pc: PixelCanvas, look: LeaderLook): void {
  const skin = look.skin;
  const side = shade(skin, -0.12);
  pc.rect(14, 19, 4, 3, shade(skin, -0.2));
  fill(pc, (x, y) => inHead(x, y), skin);
  fill(pc, (x, y) => inHead(x, y) && !inHead(x - 2, y + 1), side);
  pc.rect(7, 11, 1, 3, side).rect(25, 11, 1, 3, side);
  pc.set(10, 15, blush, 150).set(22, 15, blush, 150);

  // Ojos grandes con brillo.
  pc.rect(11, 11, 2, 2, ink).set(11, 11, cream).rect(20, 11, 2, 2, ink).set(20, 11, cream);
  if (look.lashes) pc.set(10, 10, ink).set(13, 10, ink).set(19, 10, ink).set(22, 10, ink);

  const brow = shade(look.hairColor, -0.2);
  switch (look.brows) {
    case 'stern':
      pc.line(10, 9, 13, 9, brow).line(19, 9, 22, 9, brow).set(13, 10, brow).set(19, 10, brow);
      break;
    case 'angry':
      pc.line(10, 8, 13, 10, brow).line(19, 10, 22, 8, brow).line(10, 9, 12, 10, brow).line(20, 10, 22, 9, brow);
      break;
    default:
      pc.line(11, 9, 12, 9, brow).line(20, 9, 21, 9, brow);
  }

  const noseShade = shade(skin, -0.25);
  if (look.bigNose) pc.rect(15, 12, 3, 4, shade(skin, -0.08)).rect(15, 15, 3, 1, noseShade).set(17, 13, noseShade);
  else pc.set(16, 14, noseShade);

  switch (look.mouth) {
    case 'grin':
      pc.rect(13, 16, 7, 2, mouthDark).rect(14, 16, 5, 1, cream).set(12, 15, mouthDark).set(20, 15, mouthDark);
      break;
    case 'smile':
      pc.line(14, 17, 18, 17, mouthDark).set(13, 16, mouthDark).set(19, 16, mouthDark);
      break;
    case 'lips':
      pc.rect(14, 17, 5, 1, lipRed).rect(15, 16, 3, 1, shade(lipRed, 0.2));
      break;
    case 'shout':
      pc.rect(13, 16, 6, 4, mouthDark).rect(14, 16, 4, 1, cream).rect(14, 19, 4, 1, 0xd85a6a);
      break;
    default:
      pc.line(14, 17, 18, 17, shade(skin, -0.45));
  }
}

/** Pelo de arriba (sobre la frente), recortado por la línea del flequillo. */
export function drawHairCap(pc: PixelCanvas, look: LeaderLook): void {
  const c = look.hairColor;
  const light = shade(c, 0.3);
  const dark = shade(c, -0.25);
  const cap = (line: number, grow = 1): void => fill(pc, (x, y) => y <= line && inHead(x, y, grow), c);
  switch (look.hair) {
    case 'slick':
      cap(8);
      pc.line(10, 5, 17, 4, light).line(18, 5, 20, 6, light).line(9, 8, 9, 10, c).line(23, 8, 23, 10, c).set(19, 7, dark);
      break;
    case 'bun':
      cap(8);
      pc.line(11, 6, 15, 5, light).rect(7, 9, 2, 3, c).rect(24, 9, 2, 3, c);
      break;
    case 'bald':
      pc.rect(7, 8, 2, 5, c).rect(24, 8, 2, 5, c).set(13, 6, shade(look.skin, 0.45)).set(14, 6, shade(look.skin, 0.45));
      break;
    case 'long':
    case 'longVolume':
      cap(8);
      pc.rect(8, 9, 2, look.hair === 'long' ? 6 : 9, c).rect(23, 9, 2, look.hair === 'long' ? 6 : 9, c).line(12, 5, 16, 5, light);
      pc.set(15, 9, c).set(16, 9, c).set(17, 9, c);
      break;
    case 'ponytail':
    case 'short':
      cap(8);
      [10, 13, 16, 19, 22].forEach((x) => pc.set(x, 9, c));
      pc.line(11, 5, 15, 5, light);
      break;
    case 'receding':
      cap(7);
      fill(pc, (x, y) => y >= 5 && y <= 7 && x >= 12 && x <= 20 && inHead(x, y), look.skin);
      pc.rect(8, 8, 2, 4, c).rect(23, 8, 2, 4, c).line(11, 4, 21, 4, light);
      break;
    case 'curly':
      cap(8);
      [9, 12, 15, 18, 21, 24].forEach((x, i) => pc.ellipse(x, i % 2 ? 4 : 5, 2, 2, c).set(x - 1, i % 2 ? 3 : 4, light));
      [11, 14, 17, 20, 23].forEach((x) => pc.set(x, 6, dark));
      break;
    case 'bob':
      cap(9);
      pc.line(10, 10, 15, 8, c).line(9, 10, 14, 9, c).line(12, 5, 18, 4, light);
      break;
    case 'crew':
      cap(7, 0);
      for (let x = 10; x <= 22; x += 2) pc.set(x, 6, dark);
      break;
    case 'mane':
      cap(8);
      [9, 12, 15, 18, 21].forEach((x) => pc.rect(x, 9, 2, 1, c).set(x, 10, c));
      pc.line(10, 3, 14, 2, light).line(19, 3, 23, 5, light);
      break;
    default:
      break;
  }
}

/** Gorro, bigote, barba, patillas, anteojos: lo que se dibuja al final sobre la cara. */
export function drawFaceExtras(pc: PixelCanvas, look: LeaderLook): void {
  const c = look.hairColor;
  switch (look.facial) {
    case 'mustache':
      pc.rect(12, 15, 9, 2, c).set(12, 17, c).set(20, 17, c).line(13, 15, 19, 15, shade(c, 0.2));
      break;
    case 'beard':
      fill(pc, (x, y) => y >= 14 && inHead(x, y, 1) && !(x >= 13 && x <= 19 && y >= 16 && y <= 18), c);
      pc.rect(13, 15, 7, 1, c).set(11, 18, shade(c, 0.25)).set(21, 17, shade(c, 0.25)).set(16, 20, shade(c, 0.25));
      break;
    case 'sideburns':
      pc.rect(8, 9, 3, 8, c).rect(22, 9, 3, 8, c).rect(9, 17, 2, 1, c).rect(22, 17, 2, 1, c);
      break;
    default:
      break;
  }

  switch (look.glasses) {
    case 'round':
      // Aros grandes y redondos: los ojos quedan adentro, con aire.
      [9, 18].forEach((x) => pc.line(x + 1, 9, x + 4, 9, ink).line(x + 1, 14, x + 4, 14, ink).line(x, 10, x, 13, ink).line(x + 5, 10, x + 5, 13, ink));
      pc.line(14, 11, 18, 11, ink);
      break;
    case 'square':
      pc.line(9, 10, 14, 10, ink).line(9, 13, 14, 13, ink).line(9, 10, 9, 13, ink).line(14, 10, 14, 13, ink);
      pc.line(18, 10, 23, 10, ink).line(18, 13, 23, 13, ink).line(18, 10, 18, 13, ink).line(23, 10, 23, 13, ink).line(15, 11, 17, 11, ink);
      break;
    case 'shades':
      pc.rect(9, 10, 6, 4, ink).rect(18, 10, 6, 4, ink).line(15, 11, 17, 11, ink).set(10, 11, 0x9aa1b0).set(19, 11, 0x9aa1b0);
      break;
    default:
      break;
  }
}

/** Sombrero: boina con estrella, pañuelo de la columna o gorra de comisario. */
export function drawHat(pc: PixelCanvas, look: LeaderLook, primary: number, accent: number): void {
  switch (look.hat) {
    case 'beret':
      pc.ellipse(15, 5, 10, 3, 0x22201e).rect(6, 7, 18, 2, 0x22201e).line(8, 3, 18, 2, 0x3a3734);
      pc.set(19, 5, accent).set(18, 5, accent).set(20, 5, accent).set(19, 4, accent).set(19, 6, accent);
      break;
    case 'bandana':
      pc.rect(8, 7, 17, 2, primary).line(9, 7, 23, 7, shade(primary, 0.25)).rect(25, 8, 2, 2, primary).set(27, 10, primary);
      break;
    case 'kepi':
      pc.rect(8, 2, 17, 6, primary).line(9, 2, 23, 2, shade(primary, 0.25)).rect(7, 8, 19, 1, ink).rect(15, 4, 3, 2, accent);
      break;
    default:
      break;
  }
}
