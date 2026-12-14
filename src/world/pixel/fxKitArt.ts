import { PixelCanvas } from './pixelCanvas';
import type { Rgba } from '../../ui/pixel/pixelTransform';

/**
 * Piezas del kit de efectos pixel: en vez de estirar o girar una textura, cada tamaño y cada
 * vuelta es un cuadro dibujado. Todo en blanco para teñir.
 */
const white = 0xffffff;

/** Tamaños de punto (en píxeles de arte) que tiene la tira de puntos. */
export const dotSizes = [1, 2, 3, 4, 5, 6] as const;
export const dotFrame = (size: number): string => `d${Math.max(1, Math.min(6, Math.round(size)))}`;

/** Puntos redondeados de 1 a 6 px, cada uno en su celda de 6×6 centrada. */
export function drawDotStrip(): PixelCanvas {
  const pc = new PixelCanvas(6 * dotSizes.length, 6);
  dotSizes.forEach((size, i) => {
    const o = i * 6 + Math.floor((6 - size) / 2);
    const top = Math.floor((6 - size) / 2);
    pc.rect(o, top, size, size, white);
    if (size >= 4) {
      // Esquinas recortadas: punto redondo de pixel art, no cuadrado.
      [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]].forEach(([x, y]) => pc.set(o + x, top + y, 0, 0));
    }
  });
  return pc;
}

/** Chispas en cruz de 1, 3, 5 y 7 px. */
export const sparkSizes = [1, 3, 5, 7] as const;
export const sparkFrame = (size: number): string => {
  const pick = sparkSizes.reduce((best, s) => (Math.abs(s - size) < Math.abs(best - size) ? s : best), 1);
  return `s${pick}`;
};

export function drawSparkStrip(): PixelCanvas {
  const pc = new PixelCanvas(7 * sparkSizes.length, 7);
  sparkSizes.forEach((size, i) => {
    const c = i * 7 + 3;
    const r = (size - 1) / 2;
    pc.rect(c - r, 3, size, 1, white).rect(c, 3 - r, 1, size, white);
    if (size >= 5) pc.rect(c - 1, 2, 3, 3, white);
  });
  return pc;
}

/** Papelito girando en el aire: de frente, de canto, acostado y de canto otra vez. */
export const paperFrames = ['p0', 'p1', 'p2', 'p3'] as const;

export function drawPaperStrip(): PixelCanvas {
  const pc = new PixelCanvas(3 * 4, 3);
  pc.rect(0, 0, 2, 3, white);
  pc.rect(4, 0, 1, 3, white);
  pc.rect(6, 1, 3, 2, white);
  pc.rect(9, 1, 3, 1, white);
  return pc;
}

/** Anillo isométrico (2:1) de contorno 1 px: uno por radio, así crece sin estirarse. */
export function drawIsoRing(rx: number): PixelCanvas {
  const r = Math.max(2, Math.round(rx));
  const ry = Math.max(1, Math.round(r / 2));
  const pc = new PixelCanvas(r * 2 + 1, ry * 2 + 1);
  pc.ellipseOutline(r, ry, r, ry, white);
  return pc;
}

/**
 * Achica a la mitad por moda: cada bloque de 2×2 toma el color que más se repite (los
 * transparentes ganan solo si son mayoría), así el contorno de tinta no se pierde.
 */
export function halveByMode(src: Rgba): Rgba {
  const width = Math.floor(src.width / 2);
  const height = Math.floor(src.height / 2);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const counts = new Map<number, { n: number; i: number }>();
      let clear = 0;
      for (let dy = 0; dy < 2; dy += 1) {
        for (let dx = 0; dx < 2; dx += 1) {
          const i = ((y * 2 + dy) * src.width + x * 2 + dx) * 4;
          if (src.data[i + 3] < 128) {
            clear += 1;
            continue;
          }
          const key = (src.data[i] << 16) | (src.data[i + 1] << 8) | src.data[i + 2];
          const entry = counts.get(key);
          if (entry) entry.n += 1;
          else counts.set(key, { n: 1, i });
        }
      }
      const o = (y * width + x) * 4;
      if (clear > 2 || counts.size === 0) continue;
      // Ante empate gana el más oscuro: conserva la tinta del contorno.
      const lum = (i: number): number => src.data[i] + src.data[i + 1] + src.data[i + 2];
      const pick = [...counts.values()].reduce((a, b) => (b.n > a.n || (b.n === a.n && lum(b.i) < lum(a.i)) ? b : a));
      data[o] = src.data[pick.i];
      data[o + 1] = src.data[pick.i + 1];
      data[o + 2] = src.data[pick.i + 2];
      data[o + 3] = 255;
    }
  }
  return { width, height, data };
}

/**
 * Sol de mayo de festejo: rayos alternados rectos y finos alrededor de un disco, en elipse 2:1.
 * `phase` corre los rayos media vuelta de rayo: alternar las dos fases hace que titile sin girar.
 */
export function drawSunburst(rx: number, phase: 0 | 1): PixelCanvas {
  const r = Math.max(8, Math.round(rx));
  const ry = Math.round(r / 2);
  const pc = new PixelCanvas(r * 2 + 1, ry * 2 + 1);
  const rays = 16;
  for (let i = 0; i < rays; i += 1) {
    const a = ((i + phase * 0.5) / rays) * Math.PI * 2;
    const spread = i % 2 ? 0.05 : 0.09;
    pc.polygon(
      [
        { x: r, y: ry },
        { x: r + Math.cos(a - spread) * r, y: ry + Math.sin(a - spread) * ry },
        { x: r + Math.cos(a + spread) * r, y: ry + Math.sin(a + spread) * ry },
      ],
      i % 2 ? 0xf6c445 : 0xf6b40e,
    );
  }
  const core = Math.max(4, Math.round(r / 7));
  pc.ellipse(r, ry, core, Math.round(core / 2) + 1, 0xffe08a);
  return pc;
}

/** Halo de radio r: disco lleno y un anillo tramado en damero alrededor (brillo sin degradé). */
export function drawGlow(r: number): PixelCanvas {
  const pc = new PixelCanvas(r * 2 + 1, r * 2 + 1);
  for (let y = 0; y <= r * 2; y += 1) {
    for (let x = 0; x <= r * 2; x += 1) {
      const d = Math.hypot(x - r, y - r);
      if (d <= r * 0.55) pc.set(x, y, white);
      else if (d <= r && (x + y) % 2 === 0) pc.set(x, y, white);
    }
  }
  return pc;
}

export interface BlobLook {
  /** Color del relleno y su opacidad (0..255). */
  fill: number;
  alpha: number;
  /** Borde tramado en damero (nube) o liso (charco). */
  edge: 'dither' | 'solid';
  /** Borde de otro color (charco) de 1 px. */
  rim?: number;
  /** Mancha de brillo arriba a la izquierda (agua). */
  shine?: number;
}

/**
 * Mancha isométrica (rx × ry px de arte) para zonas de misión: gas, barro, curas. Sin degradé:
 * el borde se resuelve con trama o con un contorno de 1 px.
 */
export function drawIsoBlob(rx: number, ry: number, look: BlobLook): PixelCanvas {
  const r = Math.max(2, Math.round(rx));
  const h = Math.max(1, Math.round(ry));
  const pc = new PixelCanvas(r * 2 + 1, h * 2 + 1);
  const inside = (x: number, y: number, k = 1): boolean => ((x - r) / (r * k)) ** 2 + ((y - h) / (h * k)) ** 2 <= 1;
  for (let y = 0; y <= h * 2; y += 1) {
    for (let x = 0; x <= r * 2; x += 1) {
      if (!inside(x, y)) continue;
      const core = inside(x, y, look.edge === 'dither' ? 0.8 : 1);
      if (!core && (x + y) % 2 === 1) continue;
      const border = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      if (look.rim !== undefined && border) pc.set(x, y, look.rim, Math.min(255, look.alpha + 60));
      else pc.set(x, y, look.fill, look.alpha);
    }
  }
  if (look.shine !== undefined) {
    const sx = Math.round(r * 0.7);
    const sy = Math.round(h * 0.7);
    const sw = Math.max(2, Math.round(r * 0.35));
    pc.rect(sx, sy, sw, 1, look.shine, 150).rect(sx + 1, sy + 1, Math.max(1, sw - 2), 1, look.shine, 110);
  }
  return pc;
}
