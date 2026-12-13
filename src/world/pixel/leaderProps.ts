import type { LeaderProp } from './leaderLooks';
import { ink } from './factionLooks';
import { PixelCanvas, shade, type Vec } from './pixelCanvas';

export interface PropColors {
  primary: number;
  secondary: number;
  accent: number;
}

const steel = 0x9aa1b0;
const cream = 0xf4f1ea;
const black = 0x2a2a30;
const wood = 0xb07a48;

/** El objeto típico de cada líder, apoyado en la mano que lo sostiene (`at`). */
export function drawProp(pc: PixelCanvas, prop: LeaderProp, colors: PropColors, at: Vec): void {
  const { x, y } = at;
  switch (prop) {
    case 'wheel':
      // Volante del camión, agarrado con las dos manos.
      pc.ellipseOutline(16, 28, 5, 4, black).ellipseOutline(16, 28, 4, 3, shade(black, 0.2)).rect(15, 27, 3, 3, steel).line(12, 28, 20, 28, black);
      break;
    case 'megaphone':
      pc.polygon([{ x: 17, y: 25 }, { x: 17, y: 28 }, { x: 27, y: 22 }, { x: 27, y: 31 }], cream);
      pc.line(26, 22, 26, 31, colors.accent).line(27, 22, 27, 31, shade(colors.accent, -0.2)).line(19, 25, 19, 27, colors.accent).rect(18, 28, 2, 3, black);
      [[29, 24], [30, 26], [29, 29]].forEach(([px, py]) => pc.set(px, py, cream, 170));
      break;
    case 'ballot':
      // Cartelito con la tilde del voto, en alto.
      pc.line(x, y - 1, x, 7, wood).rect(x - 5, 1, 10, 6, cream).rect(x - 5, 1, 10, 1, colors.accent);
      pc.line(x - 3, 4, x - 2, 5, colors.accent).line(x - 2, 5, x + 2, 2, colors.accent);
      break;
    case 'mic':
      pc.rect(x - 1, y - 4, 2, 4, black).ellipse(x, y - 6, 2, 2, steel).set(x - 1, y - 7, cream).set(x + 1, y - 5, shade(steel, -0.3));
      break;
    case 'pen':
      // La birome en alto, para firmar lo que haga falta.
      pc.rect(x, y - 11, 2, 10, 0xdfe6f0).rect(x, y - 12, 2, 2, 0x2a5ad8).set(x, y - 2, 0x2a5ad8).set(x + 1, y - 2, 0x2a5ad8).line(x + 2, y - 10, x + 2, y - 7, 0x2a5ad8);
      break;
    case 'chart':
      pc.rect(11, 23, 11, 9, cream).rect(15, 22, 3, 2, steel);
      pc.line(12, 30, 15, 27, 0x3ca84a).line(15, 27, 17, 29, 0x3ca84a).line(17, 29, 20, 24, 0x3ca84a).set(20, 25, 0x3ca84a);
      pc.line(12, 25, 13, 25, shade(cream, -0.3)).line(12, 31, 21, 31, shade(cream, -0.3));
      break;
    case 'baton':
      pc.line(x, y + 1, x - 4, y + 7, black).line(x + 1, y + 1, x - 3, y + 7, black).set(x - 4, y + 7, steel);
      break;
    case 'flashlight':
      pc.rect(x, y - 1, 5, 3, black).rect(x + 5, y - 2, 2, 5, steel);
      [[30, 29], [30, 31], [31, 28], [31, 30], [31, 32]].forEach(([px, py]) => pc.set(px, py, 0xfff3a0, 150));
      break;
    case 'radio':
      pc.rect(x - 1, y - 6, 4, 6, black).line(x, y - 7, x, y - 11, black).set(x + 1, y - 5, 0x3ca84a).rect(x, y - 3, 2, 1, steel);
      break;
    case 'chainsaw':
      // Motosierra: motor naranja, mango y una hoja con dientes.
      pc.rect(13, 25, 7, 6, 0xe86a1a).rect(14, 26, 5, 1, shade(0xe86a1a, 0.3)).line(14, 24, 18, 24, black).set(14, 25, black).set(18, 25, black);
      pc.rect(20, 26, 10, 3, steel).set(30, 27, steel).line(20, 26, 29, 26, shade(steel, 0.3));
      for (let tx = 20; tx <= 29; tx += 2) pc.set(tx, 25, ink).set(tx + 1, 29, ink);
      break;
    case 'balloon':
      // Globo amarillo de campaña.
      pc.line(x + 1, y - 1, 27, 10, 0xc9ccd6);
      pc.grid([' yyy ', 'yyyyy', 'yyyyy', 'yyyyy', ' yyy ', '  k  '], { y: 0xf5d22a, k: shade(0xf5d22a, -0.3) }, 25, 4);
      pc.set(26, 5, cream).set(26, 6, shade(0xf5d22a, 0.4));
      break;
    case 'tablet':
      pc.rect(11, 23, 11, 8, black).rect(12, 24, 9, 6, 0xe8f4ea).rect(12, 24, 9, 1, 0x2f9a4a);
      [26, 28].forEach((row) => pc.line(12, row, 20, row, 0x9ccaa6));
      [15, 18].forEach((col) => pc.line(col, 25, col, 29, 0x9ccaa6));
      pc.set(19, 27, 0xe2453c);
      break;
    case 'cigar':
      pc.rect(x, y, 4, 1, 0x8a5a3a).set(x + 4, y, 0xd0c8c0).set(x + 5, y - 2, 0xd0d4dc, 140).set(x + 6, y - 4, 0xd0d4dc, 110).set(x + 5, y - 5, 0xd0d4dc, 80);
      break;
    default:
      break;
  }
}
