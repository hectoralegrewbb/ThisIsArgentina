import { ink } from './factionLooks';
import { PixelCanvas } from './pixelCanvas';

/**
 * Texturas chiquitas para partículas e indicadores. Van en blanco para poder teñirlas
 * con el color que toque (equipo, orden, habilidad) sin generar una textura por color.
 */
const white = 0xffffff;

export function drawSpark(): PixelCanvas {
  return new PixelCanvas(7, 7).rect(3, 0, 1, 7, white).rect(0, 3, 7, 1, white).rect(2, 2, 3, 3, white);
}

export function drawDot(): PixelCanvas {
  return new PixelCanvas(5, 5).rect(1, 0, 3, 5, white).rect(0, 1, 5, 3, white);
}

export function drawPaper(): PixelCanvas {
  return new PixelCanvas(2, 3).rect(0, 0, 2, 3, white);
}

/** Sombra suave de piso para unidades (ancho según tamaño). */
export function drawShadow(width: number): PixelCanvas {
  const height = Math.max(4, Math.round(width / 3));
  const pc = new PixelCanvas(width, height);
  pc.ellipse((width - 1) / 2, (height - 1) / 2, width / 2 - 0.5, height / 2 - 0.5, ink, 80);
  return pc;
}

/** Anillo de selección isométrico (elipse 2:1) con "esquinas" marcadas. */
export function drawSelectionRing(width: number): PixelCanvas {
  const height = Math.round(width / 2);
  const pc = new PixelCanvas(width, height);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  pc.ellipseOutline(cx, cy, width / 2 - 0.5, height / 2 - 0.5, white);
  pc.rect(0, Math.floor(cy), 2, 1, white).rect(width - 2, Math.floor(cy), 2, 1, white);
  return pc;
}

/** Marcador de destino: rombo que late en el piso. */
export function drawMarkerRing(): PixelCanvas {
  const pc = new PixelCanvas(17, 9);
  pc.ellipseOutline(8, 4, 8, 4, white).ellipseOutline(8, 4, 3, 1.5, white);
  return pc;
}

/** Flecha que cae sobre el destino de una orden de movimiento. */
export function drawMarkerArrow(): PixelCanvas {
  return new PixelCanvas(7, 6)
    .grid(['#######', '.#####.', '..###..', '...#...'], { '#': white }, 0, 1)
    .outline(ink);
}

/** Mira de ataque. */
export function drawMarkerCross(): PixelCanvas {
  const pc = new PixelCanvas(11, 11);
  pc.ellipseOutline(5, 5, 4, 4, white);
  pc.rect(5, 0, 1, 3, white).rect(5, 8, 1, 3, white).rect(0, 5, 3, 1, white).rect(8, 5, 3, 1, white);
  return pc;
}

/** Proyectil genérico (piedra, volante, bala de agua): se tiñe por facción. */
export function drawProjectile(): PixelCanvas {
  return new PixelCanvas(4, 4).rect(1, 0, 2, 4, white).rect(0, 1, 4, 2, white).outline(ink);
}

/**
 * Burbuja de escudo (Lealtad): contorno dorado con brillo. La grande (vehículos y montados) se
 * dibuja a su tamaño, no se estira: así el contorno sigue siendo de un píxel.
 */
export function drawShieldBubble(large = false): PixelCanvas {
  const w = large ? 31 : 19;
  const h = large ? 27 : 21;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const pc = new PixelCanvas(w, h);
  pc.ellipse(cx, cy, cx + 0.5, cy + 0.5, 0xfff3c4, 60);
  pc.ellipseOutline(cx, cy, cx + 0.5, cy + 0.5, 0xffe08a);
  pc.rect(Math.round(w * 0.27), 4, 2, 1, white).rect(Math.round(w * 0.21), 5, 1, 2, white);
  if (large) pc.rect(Math.round(w * 0.27) + 3, 3, 3, 1, white);
  return pc;
}
