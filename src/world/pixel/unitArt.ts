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
export function drawVehicleStrip(factionId: keyof typeof factionLooks, palette: UnitPalette, vehicle?: FactionLook['vehicle']): PixelCanvas {
  const kind = vehicle ?? factionLooks[factionId].vehicle;
  const strip = new PixelCanvas(vehicleFrame.width * unitFrameNames.length, vehicleFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(vehicleFrame.width, vehicleFrame.height);
    const pose = poses[name];
    const spin = name.startsWith('walk') ? Number(name.at(-1)) : 0;
    const bob = name.startsWith('idle') ? pose.bob : name === 'attack2' ? 1 : spin % 2;
    drawVehicle(frame, kind, palette, bob, spin, name === 'attack1');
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
    case 'ambulance':
      pc.rect(3, y + 2, 32, 13, 0xf4f6fb).rect(3, y + 12, 32, 3, 0xc8ccd6).rect(3, y + 8, 32, 2, body);
      pc.rect(13, y + 3, 2, 6, 0xe2453c).rect(11, y + 5, 6, 2, 0xe2453c);
      pc.rect(29, y + 4, 5, 4, glass).rect(20, y + 4, 4, 3, glass);
      pc.rect(16, y, 5, 2, spin % 2 || bob ? 0xe2453c : 0x4f7df0).set(18, y - 1, 0xffffff);
      if (firing) [[20, y - 4], [23, y - 5], [26, y - 4]].forEach(([fx, fy]) => pc.set(fx, fy, 0x7dff8a));
      break;
    case 'bulldozer':
      pc.rect(4, y + 8, 27, 7, dark).rect(6, y + 6, 23, 3, palette.accent);
      pc.rect(11, y - 1, 12, 8, body).rect(13, y, 8, 4, glass).rect(11, y - 1, 12, 1, shade(body, 0.3));
      pc.rect(7, y - 3, 2, 6, 0x3b3b46).set(7, y - 4, 0x8a90a0);
      pc.line(27, y + 10, 32, y + 8, 0x5b6170);
      pc.rect(33, y + 3, 4, 13, 0x9aa1b0).rect(33, y + 3, 1, 13, 0xdde7f0).rect(36, y + 3, 1, 13, 0x5b6170);
      if (firing) pc.set(38, y + 14, 0xd3c4a3).set(39, y + 12, 0xd3c4a3).set(38, y + 10, 0xb9a782);
      break;
    case 'suv':
      pc.rect(4, y + 4, 30, 10, body).rect(4, y + 11, 30, 3, dark).rect(4, y + 8, 30, 1, palette.secondary);
      pc.rect(8, y, 20, 5, body).rect(10, y + 1, 7, 3, 0x2b3244).rect(19, y + 1, 7, 3, 0x2b3244).set(10, y + 1, 0x5b6a88);
      pc.rect(34, y + 6, 2, 7, 0x9aa1b0).rect(31, y + 6, 3, 2, 0xfff1a8);
      pc.rect(17, y - 2, 3, 2, 0x5b6170);
      if (firing) pc.rect(20, y - 3, 3, 1, 0xfff1a8).set(23, y - 3, 0xf6c445);
      break;
    case 'apc':
      pc.rect(3, y + 5, 32, 10, body).rect(3, y + 12, 32, 3, dark);
      pc.polygon([{ x: 30, y: y + 5 }, { x: 37, y: y + 9 }, { x: 37, y: y + 15 }, { x: 30, y: y + 15 }], shade(body, -0.12));
      pc.rect(5, y + 7, 24, 1, palette.secondary).rect(8, y + 9, 3, 2, glass).rect(14, y + 9, 3, 2, glass);
      pc.rect(13, y + 1, 9, 4, dark).rect(22, y + 2, 9, 1, 0x5b6170).set(15, y, spin % 2 ? 0x4f7df0 : 0xe2453c);
      if (firing) pc.rect(31, y + 1, 3, 3, 0xfff1a8).set(34, y + 2, 0xf6c445);
      break;
    case 'screen': {
      pc.rect(3, y + 10, 25, 5, dark).rect(27, y + 5, 9, 10, body).rect(31, y + 6, 4, 4, glass);
      pc.rect(13, y + 6, 2, 4, 0x5b6170);
      pc.rect(4, y - 5, 21, 12, 0x2b2b38);
      const lit = firing ? 0xffffff : palette.secondary;
      pc.rect(5, y - 4, 19, 10, lit);
      if (!firing) for (let i = 0; i < 4; i += 1) pc.rect(5 + ((i * 5 + spin * 2) % 19), y - 2 + (i % 2) * 3, 3, 2, i % 2 ? palette.primary : palette.accent);
      pc.set(6, y - 3, 0xe2453c);
      break;
    }
    case 'cosecha': {
      // El tractor rojo de Don Cosecha, con él adentro y su sombrero de paja.
      drawVehicle(pc, 'tractor', { ...palette, primary: 0xc8302a }, bob, spin, firing);
      pc.rect(11, y + 2, 3, 3, 0xd9a066).set(13, y + 3, ink);
      pc.rect(9, y + 1, 7, 1, 0xe0c27a).rect(10, y - 1, 5, 2, 0xd8b260);
      return;
    }
    case 'tractor': {
      // Capó largo adelante, cabina sobre la rueda grande y el caño de escape (el humo lo larga el juego).
      pc.rect(17, y + 6, 17, 7, body).rect(17, y + 6, 17, 1, shade(body, 0.3)).rect(17, y + 11, 17, 2, dark);
      pc.rect(33, y + 7, 2, 5, 0x5b6170).rect(19, y + 8, 12, 1, palette.secondary);
      pc.rect(6, y - 3, 13, 2, dark).rect(7, y - 1, 11, 12, body).rect(9, y + 1, 7, 5, glass).set(9, y + 1, 0xdff1ff);
      pc.rect(23, y - 1, 2, 7, 0x3b3b46).set(23, y - 2, 0x8a90a0).set(24, y - 2, 0x8a90a0);
      if (firing) pc.rect(22, y - 3, 4, 1, 0xf6c445);
      const rearY = y + 14;
      pc.ellipse(11, rearY, 6, 6, 0x2b2f3a).ellipse(11, rearY, 3, 3, palette.accent).set(11, rearY, 0x5b6170);
      [0, 1, 2, 3].forEach((i) => {
        const angle = ((i + spin * 0.5) * Math.PI) / 2;
        pc.set(11 + Math.round(Math.cos(angle) * 5), rearY + Math.round(Math.sin(angle) * 5), 0x4a4f5c);
      });
      pc.ellipse(30, y + 16, 3, 3, 0x2b2f3a).ellipse(30, y + 16, 1, 1, palette.accent);
      return;
    }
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
  const tracks = kind === 'tank' || kind === 'bulldozer';
  const wheels = tracks ? [7, 13, 19, 25, 31] : kind === 'apc' ? [8, 18, 29] : [9, 28];
  wheels.forEach((wx, i) => {
    pc.ellipse(wx, wheelY, tracks ? 2 : 3, 2, 0x2b2f3a);
    pc.set(wx + ((spin + i) % 2 ? 1 : -1), wheelY, 0x8a90a0);
  });
  if (tracks) pc.rect(4, wheelY - 3, 31, 1, 0x3b3b46);
}
