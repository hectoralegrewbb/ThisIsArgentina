import { ink, type FactionLook } from './factionLooks';
import { shade, type PixelCanvas } from './pixelCanvas';
import type { TroopProp } from './troopLooks';
import type { Pose, UnitPalette } from './unitArt';

/**
 * Props y sombreros de las tropas de M3, dibujados sobre el torso de personArt
 * (cabeza en x 9..14, brazo de adelante en x 15, pies en y 23 del lienzo del torso).
 */

const steel = 0x9aa1b0;
const dark = 0x3b3b46;
const glow = 0x9fd4ff;
const wood = 0xd9a066;
const leather = 0x8a6a48;

/** Lo que va detrás del cuerpo (mochilas). */
export function drawBackProp(pc: PixelCanvas, prop: TroopProp, palette: UnitPalette, b: number, w: number): void {
  if (prop === 'backpack') {
    pc.rect(5 - w, 12 + b, 4, 6, palette.accent).rect(5 - w, 12 + b, 4, 1, shade(palette.accent, 0.3));
    pc.rect(5 - w, 15 + b, 4, 1, shade(palette.accent, -0.3)).set(8 - w, 13 + b, dark);
  }
  if (prop === 'delivery') {
    pc.rect(2 - w, 7 + b, 7, 8, palette.accent).rect(2 - w, 7 + b, 7, 1, shade(palette.accent, 0.35));
    pc.rect(2 - w, 14 + b, 7, 1, shade(palette.accent, -0.3)).rect(8 - w, 8 + b, 1, 6, shade(palette.accent, -0.2));
    pc.rect(4 - w, 10 + b, 3, 2, palette.secondary).set(5 - w, 10 + b, palette.primary);
  }
}

/** Lo que va apoyado en el piso adelante (el mortero). */
export function drawGroundProp(pc: PixelCanvas, prop: TroopProp, pose: Pose, w: number): void {
  if (prop !== 'mortar') return;
  const x = 17 + w;
  pc.rect(x - 1, 22, 6, 1, dark);
  pc.line(x, 21, x + 3, 15, 0x5b6170).line(x + 1, 21, x + 4, 15, 0x5b6170).line(x + 1, 20, x + 3, 16, 0x8a90a0);
  pc.set(x + 1, 22, steel).set(x + 4, 22, steel);
  if (pose.arm === 'forward') pc.set(x + 4, 14, 0xfff1a8).set(x + 5, 13, 0xf6c445).set(x + 3, 13, 0xfff1a8);
}

/** Escudo largo con visor, tapa el brazo de adelante. */
export function drawBigShield(pc: PixelCanvas, b: number, push: number): void {
  const x = 15 + push;
  pc.rect(x, 7 + b, 5, 15, 0x3b4a5e);
  pc.rect(x + 1, 8 + b, 3, 3, glow).set(x + 1, 8 + b, 0xdde7f0);
  pc.rect(x + 1, 12 + b, 1, 9, 0x5d7290).rect(x + 4, 7 + b, 1, 15, 0x26303e);
  pc.rect(x, 15 + b, 5, 1, 0xf6c445);
}

/** Bombo de murga a la altura de la panza. */
function drawBombo(pc: PixelCanvas, palette: UnitPalette, b: number, w: number): void {
  const x = 15 + w;
  pc.ellipse(x + 1, 16 + b, 2, 3.5, palette.accent);
  pc.rect(x - 1, 13 + b, 1, 7, 0xf4f6fb).rect(x + 3, 13 + b, 1, 7, 0xf4f6fb);
  pc.set(x + 1, 14 + b, palette.primary).set(x + 1, 18 + b, palette.primary);
}

/**
 * Brazo de adelante con un prop nuevo. Devuelve false si el prop no es de M3
 * (y entonces lo dibuja personArt como siempre).
 */
export function drawFrontProp(pc: PixelCanvas, prop: TroopProp, pose: Pose, b: number, shirt: number, skin: number, palette: UnitPalette, w: number): boolean {
  const x = 15 + w;
  const handled: TroopProp[] = ['wrench', 'bombo', 'sling', 'laptop', 'phone', 'mortar', 'backpack', 'delivery'];
  if (!handled.includes(prop)) return false;
  if (prop === 'bombo') drawBombo(pc, palette, b, w);
  if (pose.arm === 'up') {
    pc.rect(x, 9 + b, 1, 5, shirt).rect(x, 7 + b, 2, 2, skin);
    if (prop === 'wrench') pc.line(x + 1, 6 + b, x + 3, 4 + b, steel).rect(x + 3, 2 + b, 2, 2, steel);
    if (prop === 'bombo') pc.line(x + 1, 6 + b, x + 2, 4 + b, wood);
    if (prop === 'sling') pc.line(x + 1, 6 + b, x + 3, 3 + b, leather).set(x + 4, 2 + b, 0x8a8f99).set(x + 2, 2 + b, leather);
    if (prop === 'phone') pc.rect(x, 3 + b, 2, 3, dark).set(x, 4 + b, glow);
    if (prop === 'laptop') pc.rect(x - 1, 12 + b, 5, 1, dark).rect(x + 3, 9 + b, 1, 3, glow);
    return true;
  }
  if (pose.arm === 'forward') {
    pc.rect(x, 13 + b, 3, 1, shirt).rect(x + 3, 12 + b, 2, 2, skin);
    if (prop === 'wrench') pc.line(x + 4, 12 + b, x + 6, 10 + b, steel).rect(x + 6, 8 + b, 2, 2, steel);
    if (prop === 'bombo') pc.line(x + 3, 12 + b, x + 1, 14 + b, wood);
    if (prop === 'sling') pc.line(x + 4, 12 + b, x + 7, 11 + b, leather).set(x + 8, 10 + b, 0x8a8f99);
    if (prop === 'phone') pc.rect(x + 4, 10 + b, 2, 3, dark).set(x + 4, 11 + b, glow).set(x + 7, 9 + b, glow).set(x + 8, 11 + b, glow);
    if (prop === 'laptop') pc.rect(x + 2, 14 + b, 5, 1, dark).rect(x + 6, 10 + b, 1, 4, glow).set(x + 6, 10 + b, 0xffffff);
    return true;
  }
  pc.rect(x, 13 + b, 1, 5, shirt).set(x, 18 + b, skin);
  if (prop === 'wrench') pc.line(x + 1, 17 + b, x + 1, 20 + b, steel).rect(x, 21 + b, 3, 1, steel);
  if (prop === 'bombo') pc.line(x + 1, 17 + b, x + 2, 19 + b, wood);
  if (prop === 'sling') pc.line(x + 1, 18 + b, x + 2, 21 + b, leather).set(x + 2, 22 + b, 0x8a8f99);
  if (prop === 'phone') pc.rect(x + 1, 16 + b, 2, 3, dark).set(x + 1, 17 + b, glow);
  if (prop === 'laptop') pc.rect(x - 2, 18 + b, 6, 1, dark).rect(x + 3, 15 + b, 1, 3, glow);
  return true;
}

/** Galera de murga y auriculares: los sombreros nuevos. */
export function drawExtraHeadgear(pc: PixelCanvas, look: FactionLook, palette: UnitPalette, b: number): boolean {
  if (look.headgear === 'galera') {
    pc.rect(9, 0 + b, 6, 5, 0x2b2b38).rect(8, 5 + b, 8, 1, 0x2b2b38);
    pc.rect(9, 3 + b, 6, 1, palette.accent).set(10, 1 + b, 0xffffff).set(13, 3 + b, 0xffffff);
    pc.set(9, 6 + b, look.hair);
    return true;
  }
  if (look.headgear === 'headphones') {
    pc.rect(9, 5 + b, 6, 2, look.hair).rect(9, 7 + b, 1, 2, look.hair);
    pc.rect(9, 4 + b, 6, 1, ink).rect(8, 7 + b, 2, 3, palette.accent).set(8, 7 + b, ink);
    return true;
  }
  return false;
}
