import { factionLooks, ink, skinTones, type FactionLook } from './factionLooks';
import { PixelCanvas, shade, type Rgb } from './pixelCanvas';
import { drawBackProp, drawBigShield, drawExtraHeadgear, drawFrontProp, drawGroundProp } from './troopProps';
import type { TroopProp } from './troopLooks';
import { personFrame, poses, unitFrameNames, type Pose, type UnitPalette } from './unitArt';

/**
 * Cuerpos distintos para que una tropa no parezca clonada: altos, bajitos, gorditos,
 * mujeres y varones, con varios tonos de piel. El uniforme y el prop de la facción no cambian,
 * así el rol se sigue leyendo de un vistazo.
 */
export interface BodyType {
  id: string;
  /** Píxeles de más (o de menos) de piernas: altura. */
  rise: number;
  /** 1 = torso más ancho (gordito/a). */
  wide: 0 | 1;
  female: boolean;
  skin: number;
}

export const bodyTypes: readonly BodyType[] = [
  { id: 'base', rise: 0, wide: 0, female: false, skin: 0 },
  { id: 'mujer', rise: 0, wide: 0, female: true, skin: 1 },
  { id: 'gordito', rise: -1, wide: 1, female: false, skin: 2 },
  { id: 'alta', rise: 2, wide: 0, female: true, skin: 3 },
  { id: 'bajito', rise: -2, wide: 0, female: false, skin: 4 },
  { id: 'gordita', rise: -1, wide: 1, female: true, skin: 0 },
  { id: 'alto', rise: 2, wide: 0, female: false, skin: 1 },
  { id: 'bajita', rise: -2, wide: 0, female: true, skin: 2 },
];

/** Dónde apoyan los pies dentro del frame (igual para todos los cuerpos). */
export const personFootY = 25;

/** Tira horizontal con los frames de una persona con un cuerpo dado. */
export function drawPersonStrip(factionId: keyof typeof factionLooks, role: 'melee' | 'ranged', palette: UnitPalette, body: BodyType = bodyTypes[0]): PixelCanvas {
  const look = factionLooks[factionId];
  return drawTroopStrip(look, role === 'melee' ? look.meleeProp : look.rangedProp, palette, body);
}

/** Igual que drawPersonStrip pero con look y prop elegidos (las tropas de M3 traen los suyos). */
export function drawTroopStrip(look: FactionLook, prop: TroopProp, palette: UnitPalette, body: BodyType = bodyTypes[0]): PixelCanvas {
  const strip = new PixelCanvas(personFrame.width * unitFrameNames.length, personFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(personFrame.width, personFrame.height);
    drawPersonFrame(frame, look, prop, palette, poses[name], body);
    frame.outline(ink);
    strip.stamp(frame, i * personFrame.width, 0);
  });
  return strip;
}

/**
 * Piernas en el lienzo final (largas o cortas según el cuerpo) y el resto encima, corrido hacia
 * arriba o abajo. Los héroes del modo historia lo usan de base y dibujan lo suyo encima.
 */
export function drawPersonFrame(pc: PixelCanvas, look: FactionLook, prop: TroopProp, palette: UnitPalette, pose: Pose, body: BodyType): void {
  const top = personFootY - 23 - body.rise;
  const legTop = top + 19;
  const w = body.wide;
  [10 - w, 12 + w].forEach((x, i) => {
    const step = pose.legs[i];
    const lift = Math.max(0, -step);
    pc.rect(x + step, legTop, 2, personFootY - legTop - lift, look.pants);
    pc.rect(x + step, personFootY - lift, 2, 1, ink);
    pc.set(x + step + 1, legTop, shade(look.pants, -0.25));
  });
  const upper = new PixelCanvas(personFrame.width, 26);
  drawUpperBody(upper, look, prop, palette, pose, body);
  drawGroundProp(upper, prop, pose, body.wide);
  pc.stamp(upper, 0, top);
}

export function drawUpperBody(pc: PixelCanvas, look: FactionLook, prop: TroopProp, palette: UnitPalette, pose: Pose, body: BodyType): void {
  const b = pose.bob;
  const w = body.wide;
  const skin = skinTones[body.skin % skinTones.length];
  const shirt = palette.primary;
  const shirtDark = shade(shirt, -0.28);
  const skinDark = shade(skin, -0.2);

  // prop detrás del cuerpo
  if (prop === 'flag') drawFlag(pc, palette, b, pose.wave, w);
  if (prop === 'sign') drawSign(pc, palette, b, pose.arm === 'forward' ? 2 : 0, w);
  drawBackProp(pc, prop, palette, b, w);
  if (body.female) drawLongHair(pc, look, b);

  // brazo de atrás
  pc.rect(8 - w, 13 + b, 1, 5, shirtDark);
  pc.set(8 - w, 18 + b, skinDark);

  // torso con franja de acento (más ancho y con panza si es gordito/a)
  pc.rect(9 - w, 12 + b, 6 + w * 2, 7, shirt);
  pc.rect(14 + w, 12 + b, 1, 7, shirtDark);
  if (w) pc.rect(15, 14 + b, 1, 3, shirt).set(15, 16 + b, shirtDark);
  pc.rect(9 - w, 16 + b, 6 + w * 2, 1, palette.secondary);
  pc.set(11, 12 + b, palette.accent);
  pc.set(12, 12 + b, palette.accent);

  // cabeza (cachetes si es gordito/a)
  pc.rect(9, 6 + b, 6, 6, skin);
  if (w) pc.rect(9, 11 + b, 6, 1, skinDark).set(15, 9 + b, skin);
  pc.rect(9, 10 + b, 1, 2, skinDark);
  pc.set(13, 8 + b, ink);
  if (body.female) pc.set(14, 7 + b, ink).set(13, 10 + b, 0xc8565a);
  else pc.set(14, 10 + b, skinDark);
  if (!drawExtraHeadgear(pc, look, palette, b)) drawHeadgear(pc, look, palette, b, body.female);

  // brazo de adelante y prop en la mano
  if (prop === 'bigShield') drawBigShield(pc, b, (pose.arm === 'forward' ? 1 : 0) + w);
  else if (!drawFrontProp(pc, prop, pose, b, shirt, skin, palette, w)) drawFrontArm(pc, pose, b, shirt, skin, prop, w);
  if (prop === 'shield') drawShield(pc, b, (pose.arm === 'forward' ? 1 : 0) + w);
}

/** Pelo largo o colita que asoma detrás, según lo que lleve en la cabeza. */
function drawLongHair(pc: PixelCanvas, look: FactionLook, b: number): void {
  if (look.headgear === 'hair' || look.headgear === 'beret') {
    pc.rect(8, 6 + b, 2, 7, look.hair).rect(7, 9 + b, 1, 3, look.hair);
    return;
  }
  // colita debajo de gorra, vincha o casco
  pc.rect(7, 8 + b, 2, 2, look.hair).rect(6, 10 + b, 2, 2, look.hair).set(7, 12 + b, look.hair);
}

function drawHeadgear(pc: PixelCanvas, look: FactionLook, palette: UnitPalette, b: number, female: boolean): void {
  switch (look.headgear) {
    case 'hair':
      pc.rect(9, 5 + b, 6, 2, look.hair).rect(9, 7 + b, 1, 2, look.hair);
      if (female) pc.set(14, 6 + b, look.hair);
      break;
    case 'bandana':
      pc.rect(9, 5 + b, 6, 1, look.hair).rect(9, 6 + b, 6, 2, palette.primary);
      pc.set(8, 7 + b, palette.primary).set(7, 8 + b, palette.primary);
      pc.rect(10, 7 + b, 4, 1, shade(palette.primary, -0.25));
      break;
    case 'cap':
      pc.rect(9, 4 + b, 6, 2, palette.secondary).rect(15, 5 + b, 2, 1, palette.secondary);
      pc.set(9, 6 + b, look.hair);
      pc.rect(10, 4 + b, 2, 1, palette.accent);
      break;
    case 'helmet':
      pc.rect(8, 4 + b, 8, 4, palette.secondary).rect(8, 8 + b, 1, 2, palette.secondary);
      pc.rect(9, 4 + b, 5, 1, shade(palette.secondary, 0.35));
      pc.rect(8, 7 + b, 8, 1, shade(palette.secondary, -0.3));
      break;
    case 'beret':
      pc.rect(8, 5 + b, 7, 2, palette.primary).set(10, 4 + b, palette.primary).set(11, 4 + b, palette.primary);
      pc.set(9, 7 + b, look.hair);
      pc.set(12, 5 + b, palette.accent);
      break;
    default:
      break;
  }
}

function drawFrontArm(pc: PixelCanvas, pose: Pose, b: number, shirt: Rgb, skin: Rgb, prop: string, w: number): void {
  if (prop === 'shield') return;
  const x = 15 + w;
  if (pose.arm === 'up') {
    pc.rect(x, 9 + b, 1, 5, shirt);
    pc.rect(x, 7 + b, 2, 2, skin);
    if (prop === 'baton') pc.line(x + 1, 6 + b, x + 4, 3 + b, ink);
    if (prop === 'rifle') pc.rect(13, 12 + b, 9, 1, 0x3b3b46);
    return;
  }
  if (pose.arm === 'forward') {
    pc.rect(x, 13 + b, 3, 1, shirt);
    pc.rect(x + 3, 12 + b, 2, 2, skin);
    if (prop === 'baton') pc.line(x + 4, 12 + b, x + 7, 10 + b, ink);
    if (prop === 'megaphone') drawMegaphone(pc, x + 4, 11 + b, true);
    if (prop === 'rifle') pc.rect(13, 13 + b, 10, 1, 0x3b3b46).set(23, 12 + b, 0xfff1a8).set(22, 13 + b, 0xfff1a8);
    if (prop === 'mic') pc.rect(x + 5, 11 + b, 1, 2, 0x3b3b46).set(x + 5, 10 + b, 0xbfc6d4);
    return;
  }
  pc.rect(x, 13 + b, 1, 5, shirt);
  pc.set(x, 18 + b, skin);
  if (prop === 'baton') pc.line(x + 1, 17 + b, x + 1, 20 + b, ink);
  if (prop === 'megaphone') drawMegaphone(pc, x + 1, 15 + b, false);
  if (prop === 'briefcase') pc.rect(x, 19 + b, 4, 3, 0x7a4b2a).rect(x + 1, 18 + b, 2, 1, 0x4a2c18).set(x + 3, 20 + b, 0xf6c445);
  if (prop === 'rifle') pc.line(13, 18 + b, 20, 11 + b, 0x3b3b46);
  if (prop === 'mic') pc.rect(x + 1, 15 + b, 1, 3, 0x3b3b46).set(x + 1, 14 + b, 0xbfc6d4);
}

function drawFlag(pc: PixelCanvas, palette: UnitPalette, b: number, wave: number, w: number): void {
  const x = 16 + w;
  pc.rect(x, 1 + b, 1, 18, 0x9aa1b0);
  const stripes = [palette.primary, palette.secondary, palette.primary];
  stripes.forEach((color, i) => pc.rect(x + 1, 1 + b + i * 2, 6, 2, color));
  pc.set(x + 3, 3 + b, palette.accent);
  if (wave) pc.set(x + 6, 2 + b, palette.primary).set(x + 6, 7 + b, palette.primary);
}

function drawSign(pc: PixelCanvas, palette: UnitPalette, b: number, lean: number, w: number): void {
  const x = 16 + w + lean;
  pc.line(16 + w, 18 + b, x, 6 + b, 0x8a6a48);
  pc.rect(x - 3, 1 + b, 8, 6, palette.secondary);
  pc.rect(x - 2, 3 + b, 6, 1, palette.primary);
  pc.rect(x - 2, 5 + b, 4, 1, palette.primary);
}

function drawShield(pc: PixelCanvas, b: number, push: number): void {
  pc.rect(15 + push, 10 + b, 4, 10, 0x9fb3c8);
  pc.rect(16 + push, 11 + b, 1, 8, 0xdde7f0);
  pc.rect(18 + push, 10 + b, 1, 10, 0x6f8299);
}

function drawMegaphone(pc: PixelCanvas, x: number, y: number, active: boolean): void {
  pc.rect(x, y + 1, 1, 1, 0x3b3b46).rect(x + 1, y, 2, 3, 0xe8ecf2).rect(x + 3, y - 1, 1, 5, 0xffffff);
  if (active) pc.set(x + 5, y - 1, 0xf6c445).set(x + 5, y + 3, 0xf6c445).set(x + 6, y + 1, 0xf6c445);
}
