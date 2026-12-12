import { PixelCanvas } from '../world/pixel/pixelCanvas';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/**
 * Pasa un PixelCanvas a SVG con un rect por tramo horizontal del mismo color.
 * Queda nítido a cualquier tamaño y no necesita <canvas> (funciona igual en jsdom).
 */
export function pixelCanvasToSvg(pc: PixelCanvas, className = 'pixelSvg'): string {
  const rects: string[] = [];
  for (let y = 0; y < pc.height; y += 1) {
    let x = 0;
    while (x < pc.width) {
      const alpha = pc.alphaAt(x, y);
      if (!alpha) {
        x += 1;
        continue;
      }
      const color = pc.colorAt(x, y);
      let run = 1;
      while (x + run < pc.width && pc.alphaAt(x + run, y) === alpha && pc.colorAt(x + run, y) === color) run += 1;
      const opacity = alpha < 255 ? ` fill-opacity="${(alpha / 255).toFixed(2)}"` : '';
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${hex(color)}"${opacity}/>`);
      x += run;
    }
  }
  return `<svg class="${className}" viewBox="0 0 ${pc.width} ${pc.height}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${rects.join('')}</svg>`;
}

/** Recorta un frame de una tira (para retratos de unidades). */
export function cropCanvas(source: PixelCanvas, x: number, y: number, width: number, height: number): PixelCanvas {
  const out = new PixelCanvas(width, height);
  for (let sy = 0; sy < height; sy += 1) {
    for (let sx = 0; sx < width; sx += 1) {
      const alpha = source.alphaAt(x + sx, y + sy);
      if (alpha) out.set(sx, sy, source.colorAt(x + sx, y + sy), alpha);
    }
  }
  return out;
}

/** Convierte un SVG en string a nodo DOM. */
export function svgNode(markup: string): Element {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return template.content.firstElementChild!;
}
