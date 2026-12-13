import type { ClippingArt } from '../../story/clippings';

/** Tamaño del dibujo del recorte, en pixeles del juego (después se agranda sin suavizar). */
export const artWidth = 96;
export const artHeight = 56;

const ink = '#2b2520';
const paper = '#e9dfc8';

/**
 * Tonos de imprenta vieja: 0 papel, 1 trama clara, 2 trama media, 3 tinta llena.
 * La trama es un tablero de puntos, como la foto de un diario de verdad.
 */
type Tone = 0 | 1 | 2 | 3;

interface Pen {
  rect(x: number, y: number, w: number, h: number, tone?: Tone): void;
  disc(cx: number, cy: number, r: number, tone?: Tone): void;
  line(x0: number, y0: number, x1: number, y1: number): void;
}

function pen(g: CanvasRenderingContext2D): Pen {
  const dot = (x: number, y: number, tone: Tone): void => {
    if (x < 0 || y < 0 || x >= artWidth || y >= artHeight) return;
    const on = tone === 3 || (tone === 2 && (x + y) % 2 === 0) || (tone === 1 && x % 2 === 0 && y % 2 === 0);
    g.fillStyle = on ? ink : paper;
    g.fillRect(x, y, 1, 1);
  };
  return {
    rect(x, y, w, h, tone = 3) {
      for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) dot(Math.round(x + i), Math.round(y + j), tone);
    },
    disc(cx, cy, r, tone = 3) {
      for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (i * i + j * j <= r * r + r * 0.6) dot(Math.round(cx + i), Math.round(cy + j), tone);
    },
    line(x0, y0, x1, y1) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let s = 0; s <= steps; s += 1) dot(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), 3);
    },
  };
}

/** Una fila de cabezas con cuerpos: la gente, en todos los dibujos. */
function people(p: Pen, y: number, from = 0, to = artWidth, gap = 6, seed = 1): void {
  for (let x = from + 2, i = 0; x < to - 2; x += gap, i += 1) {
    const lift = (i * 7 + seed) % 3;
    p.disc(x, y - lift, 2);
    p.rect(x - 2, y + 2 - lift, 5, artHeight - y, i % 2 ? 3 : 2);
  }
}

function casaRosada(p: Pen, x: number, y: number): void {
  p.rect(x, y, 40, 22, 2);
  p.rect(x, y, 40, 2);
  for (let i = 0; i < 4; i += 1) p.rect(x + 4 + i * 9, y + 8, 4, 8, 3);
  p.rect(x + 16, y - 6, 8, 6, 2);
}

const scenes: Record<ClippingArt, (p: Pen) => void> = {
  bridge(p) {
    p.rect(0, 0, artWidth, 30, 1);
    p.rect(0, 30, artWidth, 4);
    for (let x = 4; x < artWidth; x += 12) p.rect(x, 34, 3, 10, 3);
    p.rect(0, 44, artWidth, 12, 2);
    people(p, 24, 8, 70, 5, 2);
    p.rect(74, 14, 3, 16);
    p.rect(77, 14, 12, 7, 2);
  },
  cacerola(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(26, 22, 44, 22);
    p.rect(22, 24, 4, 3);
    p.rect(70, 24, 4, 3);
    p.rect(28, 18, 40, 4, 2);
    p.rect(44, 14, 8, 4);
    p.line(60, 4, 76, 18);
    p.line(61, 4, 77, 18);
    for (let i = 0; i < 3; i += 1) {
      p.line(12 - i * 3, 14 + i * 8, 18 - i * 3, 16 + i * 8);
      p.line(80 + i * 3, 30 + i * 6, 86 + i * 3, 28 + i * 6);
    }
  },
  crowd(p) {
    p.rect(0, 0, artWidth, 24, 1);
    p.rect(42, 4, 12, 20, 2);
    p.rect(46, 0, 4, 4);
    people(p, 32, 0, artWidth, 6, 1);
    people(p, 42, 3, artWidth, 6, 2);
    p.rect(14, 18, 2, 14);
    p.rect(16, 18, 10, 6, 2);
    p.rect(70, 16, 2, 16);
    p.rect(72, 16, 10, 6, 2);
  },
  helicopter(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    casaRosada(p, 6, 32);
    p.rect(0, 54, artWidth, 2);
    // El helicóptero, ya en el aire.
    p.disc(66, 18, 6);
    p.rect(60, 16, 20, 6);
    p.rect(80, 17, 12, 2);
    p.rect(90, 14, 2, 6);
    p.rect(52, 9, 30, 1);
    p.rect(66, 10, 1, 3);
    p.rect(62, 25, 12, 1);
    p.rect(63, 22, 1, 3);
    p.rect(72, 22, 1, 3);
    p.disc(64, 18, 2, 0);
    // Polvo de despegue y una cacerola que saluda.
    p.line(36, 30, 50, 22);
    p.line(38, 32, 54, 26);
    people(p, 50, 50, artWidth, 6, 3);
  },
  pot(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(30, 22, 36, 20);
    p.rect(26, 22, 44, 3);
    for (let i = 0; i < 3; i += 1) p.line(38 + i * 8, 18, 40 + i * 8, 6);
    p.rect(34, 42, 4, 4);
    p.rect(58, 42, 4, 4);
    p.line(32, 50, 64, 50);
    people(p, 44, 70, artWidth, 6, 1);
    people(p, 44, 0, 26, 6, 2);
  },
  prices(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(18, 10, 42, 30);
    p.rect(21, 13, 36, 24, 0);
    // Un "$" de imprenta y el número que no para de crecer.
    p.rect(26, 16, 2, 18);
    p.rect(23, 19, 8, 2);
    p.rect(23, 19, 2, 5);
    p.rect(23, 24, 8, 2);
    p.rect(29, 24, 2, 5);
    p.rect(23, 29, 8, 2);
    for (let i = 0; i < 4; i += 1) p.rect(35 + i * 5, 20, 3, 12);
    for (let i = 0; i < 3; i += 1) {
      const x = 68 + i * 9;
      p.rect(x, 18 - i * 4, 3, 22 + i * 4);
      p.line(x - 3, 21 - i * 4, x + 1, 16 - i * 4);
      p.line(x + 5, 21 - i * 4, x + 1, 16 - i * 4);
    }
    p.rect(0, 46, artWidth, 10, 2);
  },
  tractor(p) {
    p.rect(0, 0, artWidth, 30, 1);
    p.rect(0, 46, artWidth, 10, 2);
    p.disc(28, 38, 10);
    p.disc(28, 38, 4, 1);
    p.disc(60, 42, 6);
    p.rect(30, 24, 34, 12);
    p.rect(38, 12, 14, 12, 2);
    p.rect(40, 14, 10, 6, 0);
    p.rect(60, 16, 3, 8);
    p.disc(62, 10, 3, 2);
    p.disc(70, 6, 4, 1);
    p.rect(78, 30, 14, 16, 2);
  },
  vote(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(8, 40, 80, 4);
    p.rect(12, 44, 72, 12, 2);
    p.disc(48, 24, 6);
    p.rect(42, 30, 13, 10);
    p.rect(55, 22, 2, 10);
    p.disc(56, 20, 2);
    p.rect(14, 6, 18, 12, 0);
    p.rect(14, 6, 18, 1);
    p.rect(14, 17, 18, 1);
    p.rect(64, 6, 18, 12, 0);
    p.rect(64, 6, 18, 1);
    p.rect(64, 17, 18, 1);
    p.rect(20, 9, 6, 6);
    p.rect(70, 9, 6, 6);
  },
  congress(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.disc(48, 16, 10, 2);
    p.rect(44, 2, 8, 6);
    p.rect(20, 20, 56, 22, 2);
    for (let i = 0; i < 6; i += 1) p.rect(23 + i * 9, 24, 3, 18);
    p.rect(16, 42, 64, 3);
    p.rect(12, 45, 72, 3, 2);
    people(p, 50, 0, artWidth, 5, 4);
  },
  rubble(p) {
    p.rect(0, 0, artWidth, 26, 1);
    p.disc(70, 10, 8, 2);
    p.rect(58, 16, 24, 14, 2);
    for (let i = 0; i < 14; i += 1) p.disc(6 + ((i * 23) % 84), 36 + ((i * 11) % 14), 1 + (i % 3), i % 2 ? 3 : 2);
    people(p, 30, 4, 50, 6, 2);
  },
  queue(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.disc(84, 10, 6, 0);
    p.rect(66, 16, 30, 30, 2);
    p.rect(72, 26, 8, 20);
    people(p, 34, 0, 66, 7, 0);
    p.rect(0, 50, artWidth, 6);
  },
  list(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(30, 4, 36, 48, 0);
    p.rect(30, 4, 36, 1);
    p.rect(30, 51, 36, 1);
    p.rect(30, 4, 1, 48);
    p.rect(65, 4, 1, 48);
    for (let i = 0; i < 8; i += 1) {
      p.rect(34, 9 + i * 5, 14 + ((i * 5) % 9), 2, 2);
      p.rect(52, 9 + i * 5, 10, 2);
    }
    p.disc(20, 40, 6, 2);
    p.disc(78, 18, 6, 2);
  },
  camera(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(14, 16, 34, 20);
    p.disc(50, 26, 7);
    p.disc(50, 26, 3, 1);
    p.rect(20, 10, 14, 6, 2);
    p.rect(28, 36, 3, 18);
    p.rect(22, 52, 16, 2);
    p.rect(62, 10, 30, 22, 2);
    p.rect(64, 12, 26, 18, 0);
    p.rect(68, 16, 18, 2);
    p.rect(68, 21, 14, 2);
    p.rect(68, 26, 16, 2);
  },
  chainsaw(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(10, 20, 26, 18);
    p.rect(14, 14, 14, 6, 2);
    p.rect(36, 24, 50, 10, 2);
    for (let x = 38; x < 86; x += 4) {
      p.rect(x, 22, 2, 2);
      p.rect(x + 2, 34, 2, 2);
    }
    p.disc(86, 29, 5, 2);
    p.rect(0, 48, artWidth, 8, 2);
    for (let i = 0; i < 5; i += 1) p.rect(8 + i * 18, 44, 6, 4);
  },
  trophy(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(38, 8, 20, 18);
    p.rect(32, 10, 6, 2);
    p.rect(58, 10, 6, 2);
    p.rect(32, 10, 2, 8);
    p.rect(62, 10, 2, 8);
    p.rect(44, 26, 8, 8);
    p.rect(38, 34, 20, 6);
    for (let i = 0; i < 3; i += 1) p.disc(36 + i * 12, 4, 1);
    people(p, 46, 0, artWidth, 6, 5);
  },
  obelisk(p) {
    p.rect(0, 0, artWidth, artHeight, 1);
    p.rect(44, 6, 8, 40, 2);
    p.rect(46, 2, 4, 4);
    p.rect(42, 44, 12, 2);
    people(p, 40, 0, 40, 5, 1);
    people(p, 40, 56, artWidth, 5, 2);
    people(p, 48, 0, artWidth, 6, 3);
  },
};

/** Dibuja la escena del recorte en un canvas nuevo, en la trama del diario. */
export function drawClippingArt(art: ClippingArt): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = artWidth;
  canvas.height = artHeight;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = paper;
  g.fillRect(0, 0, artWidth, artHeight);
  scenes[art](pen(g));
  return canvas;
}
