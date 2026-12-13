import type { BoxColors } from '../mapArt';
import { shade, type PixelCanvas, type Rgb, type Vec } from '../pixelCanvas';

/** Colores de la facción que firman cada edificio. */
export interface StructureLook {
  primary: Rgb;
  secondary: Rgb;
  accent: Rgb;
}

/** Cómo dibujar un edificio: tamaño del lienzo y la función que lo pinta (frame 0 o 1). */
export interface StructureSpec {
  w: number;
  d: number;
  h: number;
  extraTop: number;
  draw(pc: PixelCanvas, north: Vec, look: StructureLook, frame: number): void;
}

/** Paleta de barrio porteño (revoque, ladrillo, baldosa, hierro). */
export const city = {
  beige: { top: 0xe9dcbf, left: 0xe6d2a8, right: 0xc8b189 } as BoxColors,
  cream: { top: 0xf1e8d4, left: 0xefe2c5, right: 0xd3c19c } as BoxColors,
  ocre: { top: 0xe6c487, left: 0xe2b56c, right: 0xc19450 } as BoxColors,
  concrete: { top: 0xb7b6ae, left: 0xa9a79e, right: 0x8c8a82 } as BoxColors,
  stone: { top: 0xe8e2d2, left: 0xdcd4bf, right: 0xbcb39b } as BoxColors,
  white: { top: 0xf6f4ee, left: 0xeceae3, right: 0xcfccc3 } as BoxColors,
  brick: 0xb5553a,
  joint: 0x8c3f2a,
  tile: [0xc4673f, 0xb35a36] as [Rgb, Rgb],
  slab: [0xb9b3a6, 0xaaa395] as [Rgb, Rgb],
  wood: 0x6b4429,
  glass: 0x6f93b5,
  glassDark: 0x4f6f92,
  iron: 0x2c2f3a,
  frame: 0xf4efe2,
  steel: 0x6b7180,
} as const;

/** Paredes teñidas apenas con el color de la facción (para que se lea de lejos). */
export const tinted = (base: BoxColors, color: Rgb, amount = 0.12): BoxColors => ({
  top: mix(base.top, color, amount),
  left: mix(base.left, color, amount),
  right: mix(base.right, color, amount),
});

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const ch = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export const roofOf = (color: Rgb): BoxColors => ({ top: color, left: shade(color, -0.15), right: shade(color, -0.3) });

/** Torreta chica apuntando al frente (los edificios que disparan). */
export function turret(pc: PixelCanvas, at: Vec, color = 0x4b5263): void {
  pc.rect(at.x - 3, at.y - 4, 7, 4, color).rect(at.x - 2, at.y - 5, 5, 1, shade(color, 0.25)).rect(at.x - 6, at.y - 3, 4, 1, 0x1a1c2c);
  pc.set(at.x + 1, at.y - 3, shade(color, 0.35));
}

/** Luz que titila: prendida en un cuadro, apagada en el otro. */
export function blink(pc: PixelCanvas, at: Vec, color: Rgb, frame: number): void {
  pc.set(at.x, at.y, frame ? color : shade(color, -0.55));
  if (frame) pc.set(at.x, at.y - 1, shade(color, 0.5));
}
