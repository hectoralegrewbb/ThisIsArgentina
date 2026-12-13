/** Imagen RGBA en memoria (sirve un ImageData o un PixelCanvas). */
export interface Rgba {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Gira y escala `src` sobre `out` por vecino más cercano, centrados los dos: cada pixel del
 * destino copia un pixel entero del original, sin mezclar colores. Es el giro de las consolas
 * viejas: escalonado y nítido, nunca borroso.
 */
export function rotateNearest(src: Rgba, out: Rgba, angle: number, scale: number): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const inv = 1 / Math.max(scale, 1e-3);
  const ocx = out.width / 2;
  const ocy = out.height / 2;
  const scx = src.width / 2;
  const scy = src.height / 2;
  out.data.fill(0);
  for (let y = 0; y < out.height; y += 1) {
    const v = y + 0.5 - ocy;
    for (let x = 0; x < out.width; x += 1) {
      const u = x + 0.5 - ocx;
      const sx = Math.floor((cos * u + sin * v) * inv + scx);
      const sy = Math.floor((-sin * u + cos * v) * inv + scy);
      if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
      const i = (sy * src.width + sx) * 4;
      const o = (y * out.width + x) * 4;
      out.data[o] = src.data[i];
      out.data[o + 1] = src.data[i + 1];
      out.data[o + 2] = src.data[i + 2];
      out.data[o + 3] = src.data[i + 3];
    }
  }
}

/** Mayor escala entera (mínimo 1) con la que `w × h` entra en el lugar disponible. */
export function integerFit(w: number, h: number, roomW: number, roomH: number): number {
  return Math.max(1, Math.floor(Math.min(roomW / w, roomH / h)));
}
