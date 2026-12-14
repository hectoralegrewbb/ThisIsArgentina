import { factionLooks, ink } from './factionLooks';
import { drawUpperBody, bodyTypes } from './personArt';
import { PixelCanvas, shade, type Rgb } from './pixelCanvas';
import { poses, unitFrameNames, vehicleFrame, type UnitFrameName, type UnitPalette } from './unitArt';

/** Monturas de misión: se dibujan en el frame ancho de los vehículos, con los cascos donde pisa la gente. */
export const mountFrame = vehicleFrame;
export const mountFootY = 25;

const coat: Rgb = 0x6e4426;
const coatDark = shade(coat, -0.3);
const coatLight = shade(coat, 0.18);
const mane: Rgb = 0x2b1a10;
const hoof: Rgb = 0x2b2a30;
const muzzle: Rgb = 0x4a2e1c;

/** Patas de cada frame: corrimiento en x de [atrás-lejos, atrás-cerca, adelante-lejos, adelante-cerca] y si van levantadas. */
const gait: Record<UnitFrameName, { shift: [number, number, number, number]; lift: [number, number, number, number]; rear: number }> = {
  idle0: { shift: [0, 0, 0, 0], lift: [0, 0, 0, 0], rear: 0 },
  idle1: { shift: [0, 0, 0, 0], lift: [0, 0, 0, 0], rear: 0 },
  walk0: { shift: [-1, 1, 1, -1], lift: [0, 1, 1, 0], rear: 0 },
  walk1: { shift: [0, 0, 0, 0], lift: [0, 0, 0, 0], rear: 0 },
  walk2: { shift: [1, -1, -1, 1], lift: [1, 0, 0, 1], rear: 0 },
  walk3: { shift: [0, 0, 0, 0], lift: [0, 0, 0, 0], rear: 0 },
  attack0: { shift: [0, 0, 1, 1], lift: [0, 0, 1, 1], rear: 1 },
  attack1: { shift: [0, 0, 2, 2], lift: [0, 0, 2, 2], rear: 2 },
  attack2: { shift: [0, 0, 1, 0], lift: [0, 0, 1, 0], rear: 1 },
};

/** Caballo de perfil mirando a la derecha: cuerpo, cuello, cabeza, crin, cola y cuatro patas. */
function drawHorse(pc: PixelCanvas, frame: UnitFrameName, cloth: Rgb, trim: Rgb): void {
  const g = gait[frame];
  const bob = poses[frame].bob;
  const y = 12 + bob - g.rear;
  // Cola (detrás de todo) que se mueve con el paso.
  pc.rect(7, y + 1, 2, 2, mane).rect(6, y + 3, 2, 4, mane).rect(5 + (bob ? 0 : 1), y + 7, 2, 2, mane);
  // Patas del lado de lejos, más oscuras.
  const leg = (x: number, i: number, color: Rgb): void => {
    const top = y + 6;
    const bottom = mountFootY - g.lift[i];
    pc.rect(x + g.shift[i], top, 2, bottom - top, color);
    pc.rect(x + g.shift[i], bottom, 2, 1, hoof);
  };
  leg(10, 0, coatDark);
  leg(26, 2, coatDark);
  // Cuerpo con panza más oscura y lomo con brillo.
  pc.rect(9, y, 21, 7, coat).rect(10, y - 1, 18, 1, coat);
  pc.rect(10, y + 5, 19, 2, coatDark).rect(11, y, 15, 1, coatLight);
  // Cuello que sube hacia la cabeza (se inclina más si se para de manos).
  const head = { x: 31, y: y - 7 - g.rear };
  pc.rect(27, y - 3, 4, 5, coat).rect(29, y - 5, 4, 3, coat).rect(30, head.y + 2, 3, 3, coat);
  pc.rect(28, y - 4, 2, 3, mane).rect(30, head.y + 1, 2, 3, mane).set(31, head.y, mane);
  // Cabeza alargada con hocico, ojo y oreja.
  pc.rect(head.x, head.y + 1, 4, 4, coat).rect(head.x + 4, head.y + 2, 2, 3, coat).rect(head.x + 4, head.y + 4, 2, 1, muzzle);
  pc.set(head.x + 2, head.y + 2, ink).set(head.x + 1, head.y, coat).set(head.x + 1, head.y - 1, coatDark);
  // Rienda del bocado a la mano del jinete.
  pc.set(head.x + 3, head.y + 3, trim).line(head.x + 2, head.y + 4, 24, y - 1, shade(trim, -0.35));
  // Patas del lado de cerca.
  leg(12, 1, coat);
  leg(28, 3, coat);
  // Manta de montura con el color de la fuerza y su ribete.
  pc.rect(15, y - 1, 9, 5, cloth).rect(15, y + 3, 9, 1, trim).rect(23, y - 1, 1, 5, shade(cloth, -0.3));
}

/** Pierna del jinete que cuelga por el costado, con bota y estribo. */
function drawRiderLeg(pc: PixelCanvas, pants: Rgb, frame: UnitFrameName): void {
  const y = 12 + poses[frame].bob - gait[frame].rear;
  pc.rect(19, y, 2, 4, pants).rect(19, y + 4, 3, 2, ink).set(21, y + 6, 0x9aa1b0);
}

/**
 * La Montada: un policía montado con casco y bastón sobre un caballo. Jinete y caballo llevan
 * contorno propio para que se lean como dos figuras, y todo apoya en la misma línea que la gente.
 */
export function drawMountStrip(factionId: keyof typeof factionLooks, palette: UnitPalette): PixelCanvas {
  const look = factionLooks[factionId];
  const strip = new PixelCanvas(mountFrame.width * unitFrameNames.length, mountFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(mountFrame.width, mountFrame.height);
    const horse = new PixelCanvas(mountFrame.width, mountFrame.height);
    drawHorse(horse, name, palette.primary, palette.accent);
    horse.outline(ink);
    const rider = new PixelCanvas(24, 26);
    drawUpperBody(rider, { ...look, headgear: 'helmet' }, 'baton', palette, { ...poses[name], bob: 0 }, bodyTypes[0]);
    rider.outline(ink);
    frame.stamp(horse, 0, 0);
    frame.stamp(rider, 8, 1 + poses[name].bob - gait[name].rear - 4);
    drawRiderLeg(frame, look.pants, name);
    frame.outline(ink);
    strip.stamp(frame, i * mountFrame.width, 0);
  });
  return strip;
}
