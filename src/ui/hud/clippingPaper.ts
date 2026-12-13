import type { Clipping } from '../../story/clippings';
import { drawText, lineHeight, measureText, wrapText, type TextStyle } from '../pixel/pixelFont';
import { artHeight, artWidth, drawClippingArt } from './clippingArt';

/** Ancho del diario en pixeles del juego; después se agranda entero, sin suavizar. */
export const paperWidth = 160;
const margin = 8;
const contentWidth = paperWidth - margin * 2;
/** Lugar libre alrededor para que el diario gire sin cortarse. */
export const spinRoom = 14;
/** Borde izquierdo del texto dentro del canvas. */
const left = spinRoom + margin;

const colors = { paper: '#e9dfc8', edge: '#b9ab8c', ink: '#2b2520', soft: '#6b5d4f', shadow: 'rgba(8, 6, 4, 0.55)' };

interface Block {
  height: number;
  draw(g: CanvasRenderingContext2D, y: number): void;
}

function textBlock(lines: string[], style: TextStyle, color: string, align: 'left' | 'center', step = lineHeight(style)): Block {
  return {
    height: lines.length * step,
    draw(g, y) {
      g.fillStyle = color;
      lines.forEach((line, i) => {
        const x = align === 'center' ? left + Math.floor((contentWidth - measureText(line, style)) / 2) : left;
        drawText(line, x, y + i * step, (px, py) => g.fillRect(px, py, 1, 1), style);
      });
    },
  };
}

function rule(double: boolean): Block {
  return {
    height: double ? 6 : 4,
    draw(g, y) {
      g.fillStyle = colors.ink;
      g.fillRect(left, y + 1, contentWidth, 1);
      if (double) g.fillRect(left, y + 3, contentWidth, 1);
    },
  };
}

function artBlock(clipping: Clipping): Block {
  return {
    height: artHeight + 6,
    draw(g, y) {
      const x = spinRoom + Math.floor((paperWidth - artWidth) / 2);
      g.fillStyle = colors.ink;
      g.fillRect(x - 1, y + 2, artWidth + 2, artHeight + 2);
      g.drawImage(drawClippingArt(clipping.art), x, y + 3);
    },
  };
}

function blocks(clipping: Clipping): Block[] {
  const big: TextStyle = { big: true };
  const mast: TextStyle = measureText(clipping.paper, big) <= contentWidth ? big : { bold: true };
  return [
    textBlock([clipping.paper], mast, colors.ink, 'center', lineHeight(mast) - (mast.big ? 6 : 2)),
    rule(true),
    textBlock([clipping.date], {}, colors.soft, 'center', lineHeight() - 2),
    rule(false),
    textBlock(wrapText(clipping.headline, contentWidth, big), big, colors.ink, 'center', lineHeight(big) - 6),
    artBlock(clipping),
    textBlock(wrapText(clipping.caption, contentWidth), {}, colors.soft, 'center', lineHeight() - 1),
    rule(false),
    textBlock(wrapText(clipping.deck, contentWidth), {}, colors.ink, 'left', lineHeight() - 1),
  ];
}

/** Ruido fijo por posición: el papel roto siempre se rompe igual. */
const tear = (n: number, seed: number): number => (((n * 73 + seed * 151) ^ (n * 29)) >>> 0) % 3;

/** Papel con los bordes rotos y sombra, todo en pixeles enteros. */
function drawSheet(g: CanvasRenderingContext2D, ox: number, oy: number, height: number, seed: number): void {
  const shape = (dx: number, dy: number, color: string): void => {
    g.fillStyle = color;
    for (let x = 0; x < paperWidth; x += 1) {
      const top = tear(x, seed);
      const bottom = tear(x + 97, seed);
      g.fillRect(ox + x + dx, oy + top + dy, 1, height - top - bottom);
    }
  };
  shape(2, 3, colors.shadow);
  shape(0, 0, colors.edge);
  g.fillStyle = colors.paper;
  for (let x = 1; x < paperWidth - 1; x += 1) {
    const top = tear(x, seed) + 1;
    const bottom = tear(x + 97, seed) + 1;
    g.fillRect(ox + x, oy + top, 1, height - top - bottom);
  }
}

/**
 * Arma la tapa del diario en un canvas chico: nombre y título en letra grande (Scale2x),
 * fecha, dibujo, epígrafe y bajada en la letra bitmap. Lleva lugar alrededor para girar.
 */
export function renderClippingPaper(clipping: Clipping): HTMLCanvasElement {
  const parts = blocks(clipping);
  const height = parts.reduce((sum, part) => sum + part.height, 0) + margin + 4;
  const canvas = document.createElement('canvas');
  canvas.width = paperWidth + spinRoom * 2;
  canvas.height = height + spinRoom * 2;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.imageSmoothingEnabled = false;
  drawSheet(g, spinRoom, spinRoom, height, clipping.headline.length);
  let y = spinRoom + 4;
  for (const part of parts) {
    part.draw(g, y);
    y += part.height;
  }
  return canvas;
}

/** Una línea suelta en la letra bitmap (el "Tocá para seguir"). */
export function renderPixelLine(text: string, color: string, style: TextStyle = {}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = measureText(text, style) + 2;
  canvas.height = lineHeight(style);
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = 'rgba(8, 10, 20, 0.85)';
  drawText(text, 1, 1, (px, py) => g.fillRect(px, py, 1, 1), style);
  g.fillStyle = color;
  drawText(text, 1, 0, (px, py) => g.fillRect(px, py, 1, 1), style);
  return canvas;
}
