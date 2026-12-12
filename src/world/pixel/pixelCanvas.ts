/** Color 0xRRGGBB más alfa 0..255. */
export type Rgb = number;

export interface Vec {
  x: number;
  y: number;
}

/**
 * Lienzo de píxeles en memoria (sin DOM): todo el arte del juego se pinta acá a resolución nativa
 * y Phaser lo escala con filtro "nearest". Así los bordes quedan nítidos, sin antialias.
 */
export class PixelCanvas {
  readonly data: Uint8ClampedArray;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  set(x: number, y: number, color: Rgb, alpha = 255): this {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return this;
    const i = (py * this.width + px) * 4;
    this.data[i] = (color >> 16) & 255;
    this.data[i + 1] = (color >> 8) & 255;
    this.data[i + 2] = color & 255;
    this.data[i + 3] = alpha;
    return this;
  }

  alphaAt(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.data[(y * this.width + x) * 4 + 3];
  }

  colorAt(x: number, y: number): Rgb {
    const i = (y * this.width + x) * 4;
    return (this.data[i] << 16) | (this.data[i + 1] << 8) | this.data[i + 2];
  }

  rect(x: number, y: number, w: number, h: number, color: Rgb, alpha = 255): this {
    for (let yy = 0; yy < h; yy += 1) for (let xx = 0; xx < w; xx += 1) this.set(x + xx, y + yy, color, alpha);
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Rgb, alpha = 255): this {
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(ax, ay, color, alpha);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ax += sx;
      }
      if (e2 <= dx) {
        err += dx;
        ay += sy;
      }
    }
    return this;
  }

  /** Relleno de polígono convexo o cóncavo por barrido (regla par-impar), con bordes duros. */
  polygon(points: Vec[], color: Rgb, alpha = 255): this {
    const minY = Math.floor(Math.min(...points.map((p) => p.y)));
    const maxY = Math.ceil(Math.max(...points.map((p) => p.y)));
    for (let y = minY; y < maxY; y += 1) {
      const sampleY = y + 0.5;
      const crossings: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if ((a.y <= sampleY && b.y > sampleY) || (b.y <= sampleY && a.y > sampleY)) {
          crossings.push(a.x + ((sampleY - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
      crossings.sort((m, n) => m - n);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        for (let x = Math.round(crossings[i]); x < Math.round(crossings[i + 1]); x += 1) this.set(x, y, color, alpha);
      }
    }
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: Rgb, alpha = 255): this {
    for (let y = -ry; y <= ry; y += 1) {
      for (let x = -rx; x <= rx; x += 1) {
        if ((x * x) / (rx * rx + 0.25) + (y * y) / (ry * ry + 0.25) <= 1) this.set(cx + x, cy + y, color, alpha);
      }
    }
    return this;
  }

  ellipseOutline(cx: number, cy: number, rx: number, ry: number, color: Rgb, alpha = 255): this {
    for (let y = -ry; y <= ry; y += 1) {
      for (let x = -rx; x <= rx; x += 1) {
        const inside = (px: number, py: number): boolean => (px * px) / (rx * rx + 0.25) + (py * py) / (ry * ry + 0.25) <= 1;
        if (inside(x, y) && (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1))) this.set(cx + x, cy + y, color, alpha);
      }
    }
    return this;
  }

  /**
   * Sprite por texto: cada carácter es un color de la paleta; '.' o ' ' es transparente.
   * Ideal para íconos y detalles chicos dibujados a mano.
   */
  grid(rows: string[], palette: Record<string, Rgb>, x = 0, y = 0, flip = false): this {
    rows.forEach((row, ry) => {
      [...row].forEach((char, rx) => {
        const color = palette[char];
        if (color === undefined) return;
        this.set(x + (flip ? row.length - 1 - rx : rx), y + ry, color);
      });
    });
    return this;
  }

  /** Contorno de 1 px alrededor de todo lo opaco (el "outline" clásico del pixel art). */
  outline(color: Rgb, area?: { x: number; y: number; w: number; h: number }): this {
    const x0 = area?.x ?? 0;
    const y0 = area?.y ?? 0;
    const x1 = x0 + (area?.w ?? this.width);
    const y1 = y0 + (area?.h ?? this.height);
    const marks: Array<[number, number]> = [];
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        if (this.alphaAt(x, y) > 0) continue;
        const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          return nx >= x0 && ny >= y0 && nx < x1 && ny < y1 && this.alphaAt(nx, ny) > 200;
        });
        if (touches) marks.push([x, y]);
      }
    }
    marks.forEach(([x, y]) => this.set(x, y, color));
    return this;
  }

  /** Copia otro lienzo encima (sin mezclar: lo opaco pisa). */
  stamp(source: PixelCanvas, x: number, y: number): this {
    for (let sy = 0; sy < source.height; sy += 1) {
      for (let sx = 0; sx < source.width; sx += 1) {
        const a = source.alphaAt(sx, sy);
        if (a > 0) this.set(x + sx, y + sy, source.colorAt(sx, sy), a);
      }
    }
    return this;
  }
}

/** Aclara u oscurece un color mezclándolo con blanco o negro (amount -1..1). */
export function shade(color: Rgb, amount: number): Rgb {
  const mix = (channel: number): number => Math.round(amount >= 0 ? channel + (255 - channel) * amount : channel * (1 + amount));
  return (mix((color >> 16) & 255) << 16) | (mix((color >> 8) & 255) << 8) | mix(color & 255);
}

export const hex = (value: string): Rgb => Number.parseInt(value.replace('#', ''), 16);
