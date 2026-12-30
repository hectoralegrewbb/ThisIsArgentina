import { freeLane, type Box } from './hudBlocks';

export interface Size {
  width: number;
  height: number;
}

export interface Spot {
  /** Esquina de arriba a la izquierda del globo. */
  x: number;
  y: number;
  /** Dónde va la colita, contada desde el borde izquierdo del globo. */
  tail: number;
}

/** Lo que baja la colita desde el globo, y el aire hasta la cabeza. */
export const tailReach = 22;
/**
 * Si arriba falta un poco de lugar, el globo baja hasta esto y la colita roza la cabeza. Sin este
 * margen, el saltito de la tropa en reposo alcanzaba para mandarlo a la esquina en medio de la frase.
 */
export const squeeze = 12;
const tailWidth = 18;
/** La colita no puede salir de una esquina redondeada. */
const corner = 10;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Lugar del globo encima de quien habla, dentro del hueco libre entre el HUD de arriba y el de
 * abajo. Null si ahí no entra (está tapado por el HUD, en el borde o fuera de pantalla): entonces
 * el globo va al costado, con su retrato.
 */
export function placeBalloon(head: { x: number; y: number }, size: Size, blocks: readonly Box[], viewport: Size, edge = 8): Spot | null {
  if (head.x < edge * 2 || head.x > viewport.width - edge * 2) return null;
  const x = Math.round(clamp(head.x - size.width / 2, edge, viewport.width - edge - size.width));
  const natural = Math.round(head.y - tailReach - size.height);
  const lane = freeLane(blocks, { left: x, right: x + size.width }, viewport.height);
  const y = Math.max(natural, Math.ceil(lane.top));
  if (y - natural > squeeze || head.y > lane.bottom) return null;
  const tail = Math.round(clamp(head.x - x - tailWidth / 2, corner, size.width - corner - tailWidth));
  return { x, y, tail };
}

/** ¿El globo cae sobre el centro de la pantalla, donde se mira la pelea? */
export const coversCenter = ({ x, y }: Spot, { width, height }: Size, viewport: Size): boolean =>
  x < viewport.width / 2 && x + width > viewport.width / 2 && y < viewport.height / 2 && y + height > viewport.height / 2;
