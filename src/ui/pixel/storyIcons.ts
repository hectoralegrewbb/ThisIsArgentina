import { PixelCanvas } from '../../world/pixel/pixelCanvas';
import { pixelCanvasToSvg, svgNode } from '../pixelSvg';

/**
 * Íconos pixel 9×9 propios del modo historia (tableros de misión y pantalla de historia).
 * 'o' contorno, '#' claro, '+' brillo y el resto acentos de la paleta.
 */
const palette = { o: 0x1a1c2c, '#': 0xf4f6fb, '+': 0xffffff, p: 0xf2a7b8, r: 0xe2453c, y: 0xf6c445, c: 0x74acdf, g: 0x5ad15a, s: 0x9aa1b0, b: 0xb07a48, B: 0x7d5230, S: 0x6c7488, Y: 0xc98a1e };

const grids = {
  casaRosada: ['....y....', '...ooo...', '..opppo..', '.opppppo.', 'ooooooooo', 'opopopopo', 'opopopopo', 'opppopppo', 'ooooooooo'],
  eye: ['.........', '..ooooo..', '.o#####o.', 'o##ooo##o', 'o#oc+o#oo', 'o##ooo##o', '.o#####o.', '..ooooo..', '.........'],
  saw: ['.........', '.........', 'oooooooo.', 'ossssssbo', 'ossssssbo', 'ososososo', 'o.o.o.o..', '.........', '.........'],
  bus: ['.ooooooo.', 'oyyyyyyyo', 'oy+oy+oyo', 'oyooyooyo', 'oyyyyyyyo', 'orrrrrrro', 'oyyyyyyyo', '.oo...oo.', '.oo...oo.'],
  box: ['.........', '.ooooooo.', 'obbbybbbo', 'obbbybbbo', 'ooooyoooo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', '.ooooooo.'],
  clinic: ['...ooo...', '..o###o..', '.o#####o.', 'o###r###o', 'o##rrr##o', 'o###r###o', 'o#######o', 'o##ooo##o', 'ooooooooo'],
  medalBronze: ['.rr...rr.', '.crr.rrc.', '..ccrcc..', '..obbbo..', '.ob+bbbo.', '.obbbbbo.', '.obbbBBo.', '..oBBBo..', '...ooo...'],
  medalSilver: ['.rr...rr.', '.crr.rrc.', '..ccrcc..', '..ossso..', '.os+ssso.', '.ossssso.', '.osssSSo.', '..oSSSo..', '...ooo...'],
  medalGold: ['.rr...rr.', '.crr.rrc.', '..ccrcc..', '..oyyyo..', '.oy+yyyo.', '.oyyyyyo.', '.oyyyYYo.', '..oYYYo..', '...ooo...'],
} as const;

export type StoryIcon = keyof typeof grids;

const cache = new Map<StoryIcon, string>();

export function storyIconMarkup(name: StoryIcon): string {
  let markup = cache.get(name);
  if (!markup) {
    const pc = new PixelCanvas(9, 9).grid([...grids[name]], palette);
    markup = pixelCanvasToSvg(pc, `pixelSvg pixelIcon storyIcon storyIcon--${name}`);
    cache.set(name, markup);
  }
  return markup;
}

export const storyIcon = (name: StoryIcon): Element => svgNode(storyIconMarkup(name));
