import { getFaction } from '../../factions';
import { hexToNumber } from '../../factions/types';
import { factionLooks, ink, type FactionLook } from './factionLooks';
import { heroLooks, type HeroExtra, type HeroId, type HeroItem } from './heroLooks';
import { bodyTypes, drawPersonFrame, personFootY } from './personArt';
import { PixelCanvas, shade } from './pixelCanvas';
import { personFrame, poses, unitFrameNames, type Pose, type UnitPalette } from './unitArt';

const steel = 0x9aa1b0;
const wood = 0xb07a48;
const cream = 0xf4f1ea;
const pink = 0xff7eb6;

/** Colores de la facción del héroe, con su ropa propia si la tiene. */
export function heroPalette(id: HeroId): UnitPalette {
  const hero = heroLooks[id];
  const palette = getFaction(hero.faction).palette;
  return {
    primary: hero.shirt ?? hexToNumber(palette.primary),
    secondary: hexToNumber(palette.secondary),
    accent: hexToNumber(palette.accent),
  };
}

/** Tira de frames de un héroe: el cuerpo de siempre con sus detalles y lo que lleva en la mano. */
export function drawHeroStrip(id: HeroId): PixelCanvas {
  const hero = heroLooks[id];
  const palette = heroPalette(id);
  const body = bodyTypes[hero.body];
  const look: FactionLook = { ...factionLooks[hero.faction], headgear: hero.headgear, hair: hero.hair, pants: hero.pants };
  const strip = new PixelCanvas(personFrame.width * unitFrameNames.length, personFrame.height);
  unitFrameNames.forEach((name, i) => {
    const frame = new PixelCanvas(personFrame.width, personFrame.height);
    const pose = poses[name];
    drawPersonFrame(frame, look, hero.prop, palette, pose, body);
    // Lo propio se dibuja en el mismo lugar que el torso: arriba de las piernas, según el alto.
    const top = personFootY - 23 - body.rise;
    const at = { x: 0, y: top + pose.bob, w: body.wide };
    hero.extras.forEach((extra) => drawExtra(frame, extra, hero.hair, palette, at));
    if (hero.item) drawItem(frame, hero.item, pose, at);
    frame.outline(ink);
    strip.stamp(frame, i * personFrame.width, 0);
  });
  return strip;
}

interface Spot {
  x: number;
  /** Fila del torso (y del lienzo de arriba) ya con el rebote. */
  y: number;
  w: number;
}

function drawExtra(pc: PixelCanvas, extra: HeroExtra, hair: number, palette: UnitPalette, { y, w }: Spot): void {
  switch (extra) {
    case 'curls':
      // Rulos que se escapan por arriba y a los costados.
      [9, 11, 13].forEach((x) => pc.rect(x, y + 3, 2, 1, hair));
      pc.rect(8, y + 4, 8, 2, hair).rect(8, y + 6, 1, 3, hair).set(15, y + 6, hair).set(7, y + 5, hair).set(16, y + 4, hair);
      pc.set(10, y + 4, shade(hair, 0.35)).set(13, y + 4, shade(hair, 0.35));
      break;
    case 'mustache':
      pc.rect(12, y + 10, 3, 1, hair);
      break;
    case 'bun':
      pc.rect(9, y + 4, 6, 2, hair).rect(10, y + 2, 3, 2, hair).set(11, y + 2, shade(hair, 0.3));
      break;
    case 'apron':
      pc.rect(10 - w, y + 13, 4 + w * 2, 6, cream).rect(10 - w, y + 13, 4 + w * 2, 1, shade(cream, -0.12));
      pc.set(11, y + 15, palette.accent).set(12 + w, y + 17, palette.accent);
      break;
    case 'rollers':
      [8, 10, 12, 14].forEach((x, i) => pc.rect(x, y + 4 + (i % 2), 2, 1, i % 2 ? 0x9fd4ff : 0xff9ccb));
      break;
    case 'strawHat':
      pc.rect(6, y + 5, 12, 1, 0xe0c27a).rect(9, y + 2, 6, 3, 0xd8b260).rect(9, y + 4, 6, 1, palette.accent).set(10, y + 2, 0xf0dc9a);
      break;
    case 'kepi':
      pc.rect(9, y + 2, 6, 3, 0x1f2a44).rect(9, y + 5, 7, 1, 0x141b2e).rect(14, y + 5, 3, 1, ink);
      pc.set(11, y + 3, 0xf6c445).set(12, y + 3, 0xf6c445).rect(9, y + 4, 6, 1, 0x2b3a5c);
      break;
    case 'visor':
      pc.rect(9, y + 4, 7, 1, 0x5ad15a).rect(15, y + 5, 2, 1, 0x3e9e3e);
      break;
    case 'tie':
      pc.rect(11, y + 12, 2, 1, cream).rect(11, y + 13, 1, 4, 0xc8303a).set(12, y + 13, 0xc8303a);
      break;
    case 'glasses':
      pc.rect(12, y + 8, 3, 1, 0x3b3b46).set(13, y + 8, 0x9fd4ff);
      break;
    case 'freckles':
      pc.set(10, y + 9, 0xc87a50).set(12, y + 9, 0xc87a50);
      break;
    case 'tags':
      pc.rect(10, y + 14, 2, 1, pink).rect(12 + w, y + 16, 2, 1, 0xffd23f);
      break;
    case 'poncho':
      pc.rect(8 - w, y + 12, 8 + w * 2, 2, 0xc8564a).rect(8 - w, y + 13, 8 + w * 2, 1, 0xf4f1ea);
      break;
    case 'bandana':
      // Pañuelo atado en la cabeza, con la puntita que cuelga atrás.
      pc.rect(8, y + 4, 8, 2, palette.accent).set(7, y + 6, palette.accent).set(7, y + 7, shade(palette.accent, -0.25));
      pc.set(10, y + 4, 0xffffff).set(13, y + 5, 0xffffff);
      break;
    case 'nightcap':
      // Gorro de dormir a rayas que cae de costado, con pompón.
      pc.rect(9, y + 2, 6, 3, 0x9fd4ff).rect(10, y + 2, 1, 3, 0xffffff).rect(13, y + 2, 1, 3, 0xffffff);
      pc.rect(10, y + 1, 4, 1, 0x9fd4ff).rect(14, y + 1, 3, 1, 0x9fd4ff).rect(16, y + 2, 2, 1, 0x9fd4ff).set(18, y + 3, 0x9fd4ff);
      pc.rect(18, y + 4, 2, 2, 0xffffff);
      break;
    case 'nurseCap':
      // Cofia blanca con la cruz roja, bien visible de lejos.
      pc.rect(9, y + 2, 6, 3, 0xffffff).rect(9, y + 4, 6, 1, shade(0xffffff, -0.12));
      pc.rect(11, y + 2, 2, 3, 0xd83a3a).rect(10, y + 3, 4, 1, 0xd83a3a);
      break;
    case 'grin':
      // Sonrisa de oreja a oreja: blanca, con la comisura levantada.
      pc.rect(11, y + 10, 4, 1, 0xffffff).set(15, y + 9, ink).set(10, y + 9, ink);
      break;
    case 'mane':
      // Melena desordenada que se escapa para todos lados, con patillas largas.
      pc.rect(8, y + 1, 9, 3, hair).set(7, y + 2, hair).set(17, y + 2, hair).set(9, y, hair).set(12, y - 1, hair).set(15, y, hair).set(6, y + 3, hair);
      pc.rect(8, y + 4, 1, 4, hair).rect(16, y + 4, 1, 4, hair);
      pc.set(10, y + 1, shade(hair, 0.3)).set(13, y + 2, shade(hair, 0.3)).set(15, y + 1, shade(hair, 0.3));
      break;
    case 'jersey':
      // Camiseta a bastones: rayas blancas verticales sobre el celeste.
      [10 - w, 12, 14 + w].forEach((x) => pc.rect(x, y + 12, 1, 6, 0xffffff));
      break;
    case 'pigtails':
      // Dos colitas con moño celeste, una a cada lado.
      pc.rect(7, y + 5, 1, 3, hair).rect(16, y + 5, 1, 3, hair).set(6, y + 7, hair).set(17, y + 7, hair);
      pc.set(6, y + 5, 0x9fd4ff).set(17, y + 5, 0x9fd4ff);
      break;
    case 'sunglasses':
      pc.rect(11, y + 8, 5, 1, 0x141418).set(12, y + 8, 0x5a6a8a).set(15, y + 8, 0x5a6a8a).set(10, y + 8, 0x141418);
      break;
    default:
      break;
  }
}

/** La mano de adelante está en un lugar distinto según el gesto (abajo, arriba o al frente). */
function hand(pose: Pose, { y, w }: Spot): { x: number; y: number } {
  const x = 15 + w;
  if (pose.arm === 'up') return { x: x + 1, y: y + 7 };
  if (pose.arm === 'forward') return { x: x + 4, y: y + 12 };
  return { x: x + 1, y: y + 18 };
}

function drawItem(pc: PixelCanvas, item: HeroItem, pose: Pose, spot: Spot): void {
  const h = hand(pose, spot);
  const striking = pose.arm !== 'down';
  switch (item) {
    case 'ladle':
      if (pose.arm === 'down') pc.line(h.x, h.y, h.x, h.y + 3, wood).rect(h.x - 1, h.y + 4, 3, 1, steel);
      else pc.line(h.x, h.y, h.x + 2, h.y - 3, wood).rect(h.x + 2, h.y - 5, 2, 2, steel).set(h.x + 3, h.y - 6, 0xf6c445);
      break;
    case 'cacerola':
      pc.rect(h.x, h.y - 1, 4, 3, steel).rect(h.x, h.y - 1, 4, 1, 0xdde7f0).rect(h.x + 4, h.y, 2, 1, ink);
      if (striking) pc.set(h.x + 5, h.y - 3, 0xf6c445).set(h.x + 2, h.y - 4, 0xffffff).set(h.x - 1, h.y - 3, 0xf6c445);
      break;
    case 'labelGun':
      pc.rect(h.x, h.y - 1, 4, 2, pink).set(h.x + 1, h.y + 1, shade(pink, -0.3)).set(h.x + 4, h.y - 1, 0xffffff);
      if (pose.arm === 'forward') pc.rect(h.x + 6, h.y - 2, 2, 1, 0xffd23f).rect(h.x + 9, h.y - 1, 2, 1, pink);
      break;
    case 'mate':
      pc.rect(h.x, h.y, 2, 3, 0x6b8f3a).rect(h.x, h.y, 2, 1, 0x8fb35a).set(h.x + 1, h.y - 2, steel).set(h.x + 1, h.y - 1, steel);
      break;
    case 'chori':
      // Choripán en la pinza: pan dorado y el chorizo que asoma.
      pc.rect(h.x, h.y - 1, 5, 2, 0xe0a85a).rect(h.x + 1, h.y - 2, 4, 1, 0x9a3a2a).set(h.x + 5, h.y - 2, 0x9a3a2a);
      if (striking) pc.set(h.x + 2, h.y - 4, 0xf4f1ea).set(h.x + 4, h.y - 5, 0xf4f1ea);
      break;
    case 'pillow':
      pc.rect(h.x - 1, h.y - 1, 5, 3, cream).rect(h.x - 1, h.y + 1, 5, 1, shade(cream, -0.15)).set(h.x + 3, h.y - 1, 0x9fd4ff);
      break;
    case 'syringe':
      // Jeringa gigante: tubo celeste, émbolo blanco y la aguja que brilla.
      pc.rect(h.x, h.y - 1, 4, 2, 0x9fd4ff).rect(h.x - 2, h.y - 1, 2, 2, 0xffffff).rect(h.x + 4, h.y, 2, 1, steel);
      if (striking) pc.set(h.x + 7, h.y - 1, 0xffffff).set(h.x + 6, h.y - 3, 0x9fe0ff);
      break;
    case 'clipboard':
      // La lista: tabla marrón, hoja blanca y renglones con nombres.
      pc.rect(h.x - 1, h.y - 3, 5, 6, wood).rect(h.x, h.y - 2, 3, 4, cream).rect(h.x, h.y - 1, 3, 1, 0x5a6a8a).rect(h.x, h.y + 1, 2, 1, 0x5a6a8a);
      pc.rect(h.x, h.y - 4, 3, 1, steel);
      break;
    case 'chainsaw':
      // Motosierra: motor naranja y la espada con dientes; si ataca, chispas y viruta.
      pc.rect(h.x - 1, h.y - 1, 4, 3, 0xf08a24).rect(h.x - 1, h.y - 1, 4, 1, 0xffb35a).set(h.x, h.y + 2, ink);
      pc.rect(h.x + 3, h.y - 1, 6, 2, steel).rect(h.x + 3, h.y - 1, 6, 1, 0xdde7f0);
      for (let tooth = 0; tooth < 3; tooth += 1) pc.set(h.x + 4 + tooth * 2, h.y + 1, 0xdde7f0);
      if (striking) pc.set(h.x + 10, h.y - 2, 0xffd23f).set(h.x + 9, h.y - 4, 0xffffff).set(h.x + 11, h.y + 1, 0xffd23f);
      break;
    case 'calculator':
      // Calculadora de bolsillo con la pantalla verde (siempre da menos).
      pc.rect(h.x - 1, h.y - 2, 4, 5, 0x3a3f4a).rect(h.x, h.y - 1, 2, 1, 0x9ee6a0).set(h.x, h.y + 1, cream).set(h.x + 1, h.y + 1, cream).set(h.x, h.y + 2, cream).set(h.x + 1, h.y + 2, 0xff7a59);
      break;
    case 'flag':
      // Banderita: palo de madera y las tres franjas con el sol; arriba si festeja.
      if (pose.arm === 'down') {
        pc.line(h.x, h.y - 6, h.x, h.y + 1, wood).rect(h.x + 1, h.y - 6, 5, 1, 0x74acdf).rect(h.x + 1, h.y - 5, 5, 1, 0xffffff).rect(h.x + 1, h.y - 4, 5, 1, 0x74acdf).set(h.x + 3, h.y - 5, 0xf6c445);
      } else {
        pc.line(h.x, h.y - 7, h.x, h.y, wood).rect(h.x + 1, h.y - 7, 6, 1, 0x74acdf).rect(h.x + 1, h.y - 6, 6, 1, 0xffffff).rect(h.x + 1, h.y - 5, 6, 1, 0x74acdf).set(h.x + 3, h.y - 6, 0xf6c445);
      }
      break;
    case 'vaccineBox':
      // Heladerita de vacunas con el copo de nieve.
      pc.rect(h.x - 1, h.y - 1, 6, 4, 0xe8eef4).rect(h.x - 1, h.y - 1, 6, 1, 0x74acdf).rect(h.x + 1, h.y - 3, 2, 1, steel);
      pc.set(h.x + 2, h.y + 1, 0x74acdf).set(h.x + 1, h.y + 1, 0x9fd4ff).set(h.x + 3, h.y + 1, 0x9fd4ff);
      break;
    default:
      break;
  }
}
