import { getFaction, type FactionId } from '../../factions';
import { hexToNumber } from '../../factions/types';
import { ink } from './factionLooks';
import { drawBackHair, drawFace, drawFaceExtras, drawHairCap, drawHat } from './leaderHead';
import { leaderLooks, type LeaderLook, type LeaderPose, type LeaderProp } from './leaderLooks';
import { drawProp, type PropColors } from './leaderProps';
import { PixelCanvas, shade, type Vec } from './pixelCanvas';

/** Lienzo del retrato: cabeza grande arriba y cuerpo chico abajo. */
export const leaderCanvas = { width: 32, height: 40 };

type HandShape = 'open' | 'fist' | 'point';

interface Hand {
  at: Vec;
  shape: HandShape;
}

interface PoseHands {
  left: Hand;
  right: Hand;
  /** Manos al frente del cuerpo (se dibujan arriba del torso y del objeto). */
  front: boolean;
}

const up = (side: 'left' | 'right', shape: HandShape): Hand => ({ at: side === 'left' ? { x: 5, y: 14 } : { x: 26, y: 14 }, shape });
const down = (side: 'left' | 'right', wide: boolean): Hand => ({ at: side === 'left' ? { x: wide ? 7 : 9, y: 31 } : { x: wide ? 25 : 23, y: 31 }, shape: 'fist' });
const front = (side: 'left' | 'right'): Hand => ({ at: side === 'left' ? { x: 12, y: 28 } : { x: 20, y: 28 }, shape: 'fist' });

function handsFor(pose: LeaderPose, wide: boolean): PoseHands {
  switch (pose) {
    case 'bothUp':
      return { left: up('left', 'open'), right: up('right', 'open'), front: false };
    case 'wave':
      return { left: up('left', 'open'), right: down('right', wide), front: false };
    case 'fist':
      return { left: down('left', wide), right: up('right', 'fist'), front: false };
    case 'point':
      return { left: front('left'), right: up('right', 'point'), front: true };
    case 'raise':
      return { left: down('left', wide), right: up('right', 'fist'), front: false };
    case 'hold':
      return { left: front('left'), right: front('right'), front: true };
    default:
      return { left: down('left', wide), right: down('right', wide), front: false };
  }
}

/** Retrato de un líder en su pose, con los colores de su facción. */
export function drawLeaderPortrait(factionId: FactionId, leaderId: string): PixelCanvas {
  const look = leaderLooks[leaderId];
  const palette = getFaction(factionId).palette;
  const colors: PropColors = {
    primary: hexToNumber(palette.primary),
    secondary: hexToNumber(palette.secondary),
    accent: hexToNumber(palette.accent),
  };
  const pc = new PixelCanvas(leaderCanvas.width, leaderCanvas.height);
  if (!look) return pc;
  const wide = Boolean(look.wide);
  const hands = handsFor(look.pose, wide);
  const cloth = look.outfitColor ?? colors.primary;

  drawBackHair(pc, look);
  drawLegs(pc, look, cloth);
  drawTorso(pc, look, cloth, colors, wide);
  if (!hands.front) [hands.left, hands.right].forEach((hand, i) => drawArm(pc, shoulder(i === 0, wide), hand, look, cloth));
  drawFace(pc, look);
  drawHairCap(pc, look);
  drawFaceExtras(pc, look);
  drawHat(pc, look, colors.primary, colors.accent);
  if (look.prop) drawProp(pc, look.prop, colors, propAnchor(look.prop, hands));
  if (hands.front) [hands.left, hands.right].forEach((hand, i) => drawArm(pc, shoulder(i === 0, wide), hand, look, cloth));
  pc.outline(ink);
  return pc;
}

function shoulder(left: boolean, wide: boolean): Vec {
  if (left) return { x: wide ? 10 : 11, y: 23 };
  return { x: wide ? 22 : 21, y: 23 };
}

/** Mano que sostiene el objeto: la levantada si hay una, si no la derecha. */
function propAnchor(prop: LeaderProp, hands: PoseHands): Vec {
  if (prop === 'cigar') return { x: 18, y: 17 };
  if (prop === 'mic' || prop === 'baton') return hands.left.at;
  return hands.right.at;
}

function drawLegs(pc: PixelCanvas, look: LeaderLook, cloth: number): void {
  const shoes = 0x2a2a30;
  if (look.outfit === 'dress') {
    pc.polygon([{ x: 11, y: 30 }, { x: 22, y: 30 }, { x: 24, y: 37 }, { x: 9, y: 37 }], cloth);
    pc.line(10, 36, 23, 36, shade(cloth, -0.18));
    pc.rect(12, 37, 2, 2, look.skin).rect(19, 37, 2, 2, look.skin).rect(11, 39, 4, 1, shoes).rect(18, 39, 4, 1, shoes);
    return;
  }
  const pants = look.outfit === 'uniform' ? shade(cloth, -0.25) : 0x2e3340;
  pc.rect(12, 31, 9, 7, pants).line(16, 33, 16, 37, shade(pants, -0.3));
  pc.rect(11, 38, 5, 2, shoes).rect(17, 38, 5, 2, shoes);
}

function drawTorso(pc: PixelCanvas, look: LeaderLook, cloth: number, colors: PropColors, wide: boolean): void {
  const left = wide ? 9 : 11;
  const width = wide ? 15 : 11;
  const dark = shade(cloth, -0.2);
  pc.rect(left, 22, width, 10, cloth).set(left, 22, 0, 0).set(left + width - 1, 22, 0, 0);
  pc.line(left + width - 2, 23, left + width - 2, 31, dark);
  const mid = 16;
  switch (look.outfit) {
    case 'uniform':
      [24, 27, 30].forEach((y) => pc.set(mid, y, colors.accent));
      pc.rect(left, 22, 2, 1, colors.accent).rect(left + width - 2, 22, 2, 1, colors.accent).rect(14, 22, 5, 1, dark);
      break;
    case 'jacket':
      pc.rect(14, 22, 5, 10, look.outfitColor ? colors.primary : colors.secondary).line(13, 22, 14, 27, dark).line(19, 22, 18, 27, dark);
      break;
    case 'shirt':
      pc.set(14, 22, 0xffffff).set(18, 22, 0xffffff).set(15, 23, dark).set(17, 23, dark).line(mid, 24, mid, 31, dark);
      break;
    case 'suit':
      pc.rect(14, 22, 5, 6, 0xf4f1ea).rect(15, 23, 3, 1, colors.accent).rect(mid, 24, 1, 5, colors.accent).line(13, 22, 15, 28, dark).line(19, 22, 17, 28, dark);
      break;
    case 'vest':
      pc.rect(left + 1, 25, 3, 2, shade(cloth, 0.2)).rect(left + width - 4, 25, 3, 2, shade(cloth, 0.2)).line(mid, 22, mid, 31, dark);
      break;
    case 'dress':
      pc.rect(14, 22, 5, 1, shade(cloth, 0.25));
      break;
    default:
      break;
  }
  if (look.sash) {
    const stripes = [colors.secondary, colors.accent, colors.primary];
    stripes.forEach((color, i) => pc.line(left + 1 + i, 22, left + width - 4 + i, 31, color));
  }
}

function drawArm(pc: PixelCanvas, from: Vec, hand: Hand, look: LeaderLook, cloth: number): void {
  const sleeve = look.outfit === 'dress' ? look.skin : shade(cloth, -0.08);
  pc.line(from.x, from.y, hand.at.x, hand.at.y, sleeve).line(from.x + 1, from.y, hand.at.x + 1, hand.at.y, sleeve);
  const { x, y } = hand.at;
  const skin = look.skin;
  const knuckle = shade(skin, -0.2);
  switch (hand.shape) {
    case 'open':
      pc.rect(x - 1, y - 1, 3, 2, skin).set(x - 1, y - 3, skin).set(x - 1, y - 2, skin).set(x + 1, y - 3, skin).set(x + 1, y - 2, skin).set(x, y - 2, skin);
      break;
    case 'point':
      pc.rect(x - 1, y - 1, 3, 3, skin).rect(x, y - 4, 1, 3, skin).line(x - 1, y, x + 1, y, knuckle);
      break;
    default:
      pc.rect(x - 1, y - 1, 3, 3, skin).line(x - 1, y - 1, x + 1, y - 1, knuckle);
  }
}
