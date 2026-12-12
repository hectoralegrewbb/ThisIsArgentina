import { factionLooks, ink, type FactionLook } from './factionLooks';
import { PixelCanvas, shade, type Rgb } from './pixelCanvas';

export const unitFrameNames = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'attack0', 'attack1', 'attack2'] as const;
export type UnitFrameName = (typeof unitFrameNames)[number];

/** 28 de alto: deja lugar arriba para los cuerpos altos (los pies apoyan en y = 25). */
export const personFrame = { width: 24, height: 28 };
export const vehicleFrame = { width: 40, height: 28 };

export interface UnitPalette {
  primary: Rgb;
  secondary: Rgb;
  accent: Rgb;
}

export interface Pose {
  bob: number;
  legs: [number, number];
  arm: 'down' | 'up' | 'forward';
  wave: number;
}

export const poses: Record<UnitFrameName, Pose> = {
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
