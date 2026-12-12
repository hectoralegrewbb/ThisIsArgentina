import { factionLooks, ink, skinTones, type FactionLook } from './factionLooks';
import { PixelCanvas, shade, type Rgb } from './pixelCanvas';

export const unitFrameNames = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'attack0', 'attack1', 'attack2'] as const;
export type UnitFrameName = (typeof unitFrameNames)[number];

export const personFrame = { width: 24, height: 26 };
export const vehicleFrame = { width: 40, height: 28 };

export interface UnitPalette {
  primary: Rgb;
  secondary: Rgb;
  accent: Rgb;
}

interface Pose {
  bob: number;
  legs: [number, number];
  arm: 'down' | 'up' | 'forward';
  wave: number;
}

const poses: Record<UnitFrameName, Pose> = {
  idle0: { bob: 0, legs: [0, 0], arm: 'down', wave: 0 },
  idle1: { bob: 1, legs: [0, 0], arm: 'down', wave: 1 },
  walk0: { bob: 0, legs: [1, -1], arm: 'down', wave: 0 },
  walk1: { bob: 1, legs: [0, 0], arm: 'down', wave: 1 },
  walk2: { bob: 0, legs: [-1, 1], arm: 'down', wave: 0 },
  walk3: { bob: 1, legs: [0, 0], arm: 'down', wave: 1 },
  attack0: { bob: 0, legs: [0, 0], arm: 'up', wave: 0 },
  attack1: { bob: 1, legs: [1, -1], arm: 'forward', wave: 1 },
  attack2: { bob: 0, legs: [1, 0], arm: 'forward', wave: 0 },
};

/** Tira horizontal con los frames de una persona (militante, agitador...). */
export function drawPersonStrip(factionId: keyof typeof factionLooks, role: 'melee' | 'ranged', palette: UnitPalette): PixelCanvas {
  const look = factionLooks[factionId];
  const strip = new PixelCanvas(personFrame.width * unitFrameNames.length, personFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(personFrame.width, personFrame.height);
    drawPerson(frame, look, role, palette, poses[name], skinTones[role === 'melee' ? 0 : 1]);
    frame.outline(ink);
    strip.stamp(frame, i * personFrame.width, 0);
  });
  return strip;
}

function drawPerson(pc: PixelCanvas, look: FactionLook, role: 'melee' | 'ranged', palette: UnitPalette, pose: Pose, skin: Rgb): void {
  const b = pose.bob;
  const shirt = palette.primary;
  const shirtDark = shade(shirt, -0.28);
  const skinDark = shade(skin, -0.2);
  const prop = role === 'melee' ? look.meleeProp : look.rangedProp;

  // prop detrás del cuerpo
  if (prop === 'flag') drawFlag(pc, palette, b, pose.wave);
  if (prop === 'sign') drawSign(pc, palette, b, pose.arm === 'forward' ? 2 : 0);

  // piernas y zapatillas
  const legX = [10, 12];
  legX.forEach((x, i) => {
    const step = pose.legs[i];
    pc.rect(x + step, 19, 2, 4 - Math.max(0, -step), look.pants);
    pc.rect(x + step, 23 - Math.max(0, -step), 2, 1, ink);
    pc.set(x + step + 1, 19, shade(look.pants, -0.25));
  });

  // brazo de atrás
  pc.rect(8, 13 + b, 1, 5, shirtDark);
  pc.set(8, 18 + b, skinDark);

  // torso con franja de acento
  pc.rect(9, 12 + b, 6, 7, shirt);
  pc.rect(14, 12 + b, 1, 7, shirtDark);
  pc.rect(9, 16 + b, 6, 1, palette.secondary);
  pc.set(11, 12 + b, palette.accent);
  pc.set(12, 12 + b, palette.accent);

  // cabeza
  pc.rect(9, 6 + b, 6, 6, skin);
  pc.rect(9, 10 + b, 1, 2, skinDark);
  pc.set(13, 8 + b, ink);
  pc.set(14, 10 + b, skinDark);
  drawHeadgear(pc, look, palette, b);

  // brazo de adelante y prop en la mano
  drawFrontArm(pc, pose, b, shirt, skin, prop);
  if (prop === 'shield') drawShield(pc, b, pose.arm === 'forward' ? 1 : 0);
}

function drawHeadgear(pc: PixelCanvas, look: FactionLook, palette: UnitPalette, b: number): void {
  switch (look.headgear) {
    case 'hair':
      pc.rect(9, 5 + b, 6, 2, look.hair).rect(9, 7 + b, 1, 2, look.hair);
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

function drawFrontArm(pc: PixelCanvas, pose: Pose, b: number, shirt: Rgb, skin: Rgb, prop: string): void {
  if (prop === 'shield') return;
  if (pose.arm === 'up') {
    pc.rect(15, 9 + b, 1, 5, shirt);
    pc.rect(15, 7 + b, 2, 2, skin);
    if (prop === 'baton') pc.line(16, 6 + b, 19, 3 + b, ink);
    if (prop === 'rifle') pc.rect(13, 12 + b, 9, 1, 0x3b3b46);
    return;
  }
  if (pose.arm === 'forward') {
    pc.rect(15, 13 + b, 3, 1, shirt);
    pc.rect(18, 12 + b, 2, 2, skin);
    if (prop === 'baton') pc.line(19, 12 + b, 22, 10 + b, ink);
    if (prop === 'megaphone') drawMegaphone(pc, 19, 11 + b, true);
    if (prop === 'rifle') {
      pc.rect(13, 13 + b, 10, 1, 0x3b3b46).set(23, 12 + b, 0xfff1a8).set(22, 13 + b, 0xfff1a8);
    }
    if (prop === 'mic') pc.rect(20, 11 + b, 1, 2, 0x3b3b46).set(20, 10 + b, 0xbfc6d4);
    return;
  }
  pc.rect(15, 13 + b, 1, 5, shirt);
  pc.set(15, 18 + b, skin);
  if (prop === 'baton') pc.line(16, 17 + b, 16, 20 + b, ink);
  if (prop === 'megaphone') drawMegaphone(pc, 16, 15 + b, false);
  if (prop === 'briefcase') pc.rect(15, 19 + b, 4, 3, 0x7a4b2a).rect(16, 18 + b, 2, 1, 0x4a2c18).set(18, 20 + b, 0xf6c445);
  if (prop === 'rifle') pc.line(13, 18 + b, 20, 11 + b, 0x3b3b46);
  if (prop === 'mic') pc.rect(16, 15 + b, 1, 3, 0x3b3b46).set(16, 14 + b, 0xbfc6d4);
}

function drawFlag(pc: PixelCanvas, palette: UnitPalette, b: number, wave: number): void {
  pc.rect(16, 1 + b, 1, 18, 0x9aa1b0);
  const stripes = [palette.primary, palette.secondary, palette.primary];
  stripes.forEach((color, i) => pc.rect(17, 1 + b + i * 2, 6, 2, color));
  pc.set(19, 3 + b, palette.accent);
  if (wave) pc.rect(22, 1 + b, 1, 6, 0, 0).set(22, 2 + b, palette.primary).set(22, 7 + b, palette.primary);
}

function drawSign(pc: PixelCanvas, palette: UnitPalette, b: number, lean: number): void {
  pc.line(16, 18 + b, 16 + lean, 6 + b, 0x8a6a48);
  pc.rect(13 + lean, 1 + b, 8, 6, palette.secondary);
  pc.rect(14 + lean, 3 + b, 6, 1, palette.primary);
  pc.rect(14 + lean, 5 + b, 4, 1, palette.primary);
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

/** Tira de frames de un vehículo: ruedas que giran, rebote y disparo. */
export function drawVehicleStrip(factionId: keyof typeof factionLooks, palette: UnitPalette): PixelCanvas {
  const look = factionLooks[factionId];
  const strip = new PixelCanvas(vehicleFrame.width * unitFrameNames.length, vehicleFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(vehicleFrame.width, vehicleFrame.height);
    const pose = poses[name];
    const spin = name.startsWith('walk') ? Number(name.at(-1)) : 0;
    const bob = name.startsWith('idle') ? pose.bob : name === 'attack2' ? 1 : spin % 2;
    drawVehicle(frame, look.vehicle, palette, bob, spin, name === 'attack1');
    frame.outline(ink);
    strip.stamp(frame, i * vehicleFrame.width, 0);
  });
  return strip;
}

function drawVehicle(pc: PixelCanvas, kind: FactionLook['vehicle'], palette: UnitPalette, bob: number, spin: number, firing: boolean): void {
  const body = palette.primary;
  const dark = shade(body, -0.3);
  const glass = 0x9fd4ff;
  const y = 6 + bob;
  switch (kind) {
    case 'bus':
      pc.rect(3, y + 2, 32, 13, body).rect(3, y + 12, 32, 3, dark);
      pc.rect(3, y + 9, 32, 2, palette.secondary);
      for (let x = 6; x < 32; x += 5) pc.rect(x, y + 4, 4, 4, glass);
      pc.rect(31, y + 4, 3, 7, glass);
      pc.rect(14, y - 1, 8, 3, 0x9aa1b0).rect(22, y - 1, 6, 1, 0x9aa1b0);
      if (firing) pc.rect(28, y - 2, 8, 1, 0x9fd4ff).rect(33, y - 3, 4, 1, 0xffffff).set(37, y - 2, 0x9fd4ff);
      break;
    case 'truck':
      pc.rect(3, y, 22, 15, palette.secondary).rect(3, y + 12, 22, 3, shade(palette.secondary, -0.3));
      pc.rect(5, y + 3, 18, 2, body).rect(5, y + 7, 18, 2, body);
      pc.rect(25, y + 5, 11, 10, body).rect(30, y + 6, 5, 4, glass).rect(25, y + 12, 11, 3, dark);
      if (firing) pc.rect(36, y + 8, 3, 2, 0xf6c445);
      break;
    case 'van':
      pc.rect(4, y + 3, 30, 12, palette.secondary).rect(4, y + 12, 30, 3, shade(palette.secondary, -0.3));
      pc.rect(4, y + 8, 30, 2, body).rect(27, y + 4, 6, 4, glass);
      pc.rect(12, y - 2, 1, 5, 0x9aa1b0).ellipse(12, y - 3, 3, 1, 0xe8ecf2).set(12, y - 3, palette.accent);
      if (firing) [[15, y - 6], [17, y - 8], [19, y - 6]].forEach(([fx, fy]) => pc.set(fx, fy, palette.accent));
      break;
    default:
      pc.rect(3, y + 6, 32, 9, dark).rect(5, y + 4, 28, 3, body);
      pc.rect(12, y, 14, 6, body).rect(13, y, 12, 1, shade(body, 0.3));
      pc.rect(26, y + 2, 12, 2, 0x5b6170);
      pc.rect(16, y + 2, 2, 2, palette.accent);
      if (firing) pc.rect(38, y + 1, 2, 4, 0xfff1a8).set(39, y, 0xf6c445).set(39, y + 5, 0xf6c445);
      break;
  }
  // ruedas u orugas
  const wheelY = y + 16;
  const wheels = kind === 'tank' ? [7, 13, 19, 25, 31] : [9, 28];
  wheels.forEach((wx, i) => {
    pc.ellipse(wx, wheelY, kind === 'tank' ? 2 : 3, 2, 0x2b2f3a);
    pc.set(wx + ((spin + i) % 2 ? 1 : -1), wheelY, 0x8a90a0);
  });
  if (kind === 'tank') pc.rect(4, wheelY - 3, 31, 1, 0x3b3b46);
}
