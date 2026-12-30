import { PixelCanvas } from '../world/pixel/pixelCanvas';
import { pixelCanvasToSvg, svgNode } from './pixelSvg';

/**
 * Íconos pixel 9×9 dibujados con grillas. '#' = color principal, 'o' = contorno,
 * '+' = brillo, '*' = acento. Se renderizan a SVG una sola vez y se clonan.
 */
const palette = { '#': 0xf4f6fb, o: 0x1a1c2c, '+': 0xffffff, '*': 0xf6c445, r: 0xe2453c, c: 0x74acdf, g: 0x5ad15a, y: 0xffd76a };

const grids = {
  gold: ['..ooooo..', '.oyyyyyo.', 'oyy+yyy*o', 'oy+yyyy*o', 'oyyyyyy*o', 'oyyyyy**o', 'oyyy***.o', '.o*****o.', '..ooooo..'],
  influence: ['....o....', '...oco...', '...oco...', 'oooo+oooo', 'occ+++cco', 'oooo+oooo', '...oco...', '...oco...', '....o....'],
  population: ['.ooo.ooo.', 'o###o###o', 'o###o###o', '.ooo.ooo.', 'o###o###o', 'o###o###o', 'o###o###o', 'o###o###o', 'ooooooooo'],
  produce: ['..o.o.o..', '.o#o#o#o.', '.o#o#o#oo', '.o######o', 'oo######o', 'o#######o', '.o#####o.', '..o###o..', '..ooooo..'],
  center: ['....o....', '...o#o...', '..o...o..', '.o..o..o.', 'o#.o*o.#o', '.o..o..o.', '..o...o..', '...o#o...', '....o....'],
  all: ['ooo.ooo..', 'o#o.o#o..', 'ooo.ooo..', '.........', 'ooo.ooo.o', 'o#o.o#oo#', 'ooo.ooo.o', '.........', '..ooooooo'],
  move: ['....o....', '...o#o...', '..o###o..', '.o#####o.', 'ooo###ooo', '..o###o..', '..o###o..', '..o###o..', '..ooooo..'],
  attack: ['o.......o', 'oo.....oo', '.o#...#o.', '..o#.#o..', '...o#o...', '..o#.#o..', '.o#...#o.', 'oo.....oo', 'o.......o'],
  defend: ['ooooooooo', 'o###+###o', 'o##+*+##o', 'o###+###o', 'o#######o', '.o#####o.', '.o#####o.', '..o###o..', '...ooo...'],
  guard: ['.........', '..ooooo..', '.o#####o.', 'o##ooo##o', 'o#o*+o#oo', 'o##ooo##o', '.o#####o.', '..ooooo..', '.........'],
  patrol: ['..oooo...', '.o####o..', 'o#o..o#o.', 'o#o...ooo', '.......o.', 'ooo...o#o', '.o#o..o#o', '..o####o.', '...oooo..'],
  returnBase: ['....o....', '...o#o...', '..o###o..', '.o#####o.', 'ooo###ooo', '.o#ooo#o.', '.o#o*o#o.', '.o#o*o#o.', '.ooooooo.'],
  stop: ['..ooooo..', '.o#####o.', 'o##o#o##o', 'o##o#o##o', 'o##o#o##o', 'o##o#o##o', 'o#######o', '.o#####o.', '..ooooo..'],
  vibrate: ['o.ooooo.o', 'o.o###o.o', '..o#+#o..', 'o.o###o.o', 'o.o###o.o', '..o###o..', 'o.o###o.o', 'o.oo*oo.o', '..ooooo..'],
  turnRight: ['..oooo...', '.o####o..', 'o#oooo#o.', 'o#o..o#o.', 'o#o.oo#oo', 'o#o.o###o', 'o#o..o#o.', '.o#o..o..', '..oo.....'],
  turnLeft: ['...oooo..', '..o####o.', '.o#oooo#o', '.o#o..o#o', 'oo#oo.o#o', 'o###o.o#o', '.o#o..o#o', '..o..o#o.', '.....oo..'],
  pin: ['...ooo...', '..o#+#o..', '..o###o..', '.ooo#ooo.', 'o###*###o', '.ooooooo.', '....o....', '....o....', '....o....'],
  close: ['.........', '.oo...oo.', '.o#o.o#o.', '..o#o#o..', '...o#o...', '..o#o#o..', '.o#o.o#o.', '.oo...oo.', '.........'],
  flag: ['oo.......', 'o#oooo...', 'o#yyyyoo.', 'o#y+yyyyo', 'o#yyyyyyo', 'o#yyyyoo.', 'o#oooo...', 'o#.......', 'ooo......'],
  ranged: ['......oo.', '....oo#o.', '..oo###o.', 'oo#####o.', 'o#*####o.', 'oo#####o.', '..oo###o.', '....oo#o.', '......oo.'],
  tank: ['.........', '...ooo...', '..o###ooo', '..o###***', 'ooooooooo', 'o#######o', 'o#o#o#o#o', '.ooooooo.', '.........'],
  build: ['....o....', '...o#o...', '..o###o..', '.o#####o.', 'ooooooooo', '.o#*#*#o.', '.o#####o.', '.o##o##o.', '.ooooooo.'],
  repair: ['......oo.', '.....o#*o', '....o###o', '...o###o.', '..o#oo.o.', '.o#o.....', 'o#o......', 'o#o......', '.o.......'],
  pause: ['.........', '.ooo.ooo.', '.o#o.o#o.', '.o#o.o#o.', '.o#o.o#o.', '.o#o.o#o.', '.o#o.o#o.', '.ooo.ooo.', '.........'],
  play: ['.oo......', '.o#oo....', '.o###oo..', '.o#####o.', '.o######o', '.o#####o.', '.o###oo..', '.o#oo....', '.oo......'],
  lock: ['..ooooo..', '.o#...#o.', '.o#...#o.', 'ooooooooo', 'o*******o', 'o***o***o', 'o***o***o', 'o*******o', 'ooooooooo'],
  check: ['.........', '.......oo', '......ogo', '.oo..ogo.', 'ogo.ogo..', '.ogogo...', '..ogo....', '...o.....', '.........'],
  heart: ['.........', '.oo...oo.', 'o+ro.orro', 'o+rrorrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'],
  info: ['..ooooo..', '.o#####o.', 'o###o###o', 'o#######o', 'o###o###o', 'o###o###o', 'o###o###o', '.o#####o.', '..ooooo..'],
  speed: ['.........', 'oo..oo...', 'o#o.o#o..', '.o#o.o#o.', '..o#o.o#o', '.o#o.o#o.', 'o#o.o#o..', 'oo..oo...', '.........'],
  area: ['oo.oo.oo.', 'o#.....#o', '.........', 'o.......o', 'o...+...o', '.........', 'o.......o', 'o#.....#o', '.oo.oo.oo'],
  star: ['....o....', '...o*o...', 'oooo**ooo', 'o*******o', '.o*****o.', '..o***o..', '.o**o**o.', '.o*o.o*o.', '.oo...oo.'],
  book: ['.........', 'oooo.oooo', 'o##o.o##o', 'o#+#o#+#o', 'o###o###o', 'o#+#o#+#o', 'o###o###o', 'oooo*oooo', '...ooo...'],
  gear: ['...o#o...', '.oo###oo.', '.o#####o.', 'o##ooo##o', 'o#o...o#o', 'o##ooo##o', '.o#####o.', '.oo###oo.', '...o#o...'],
  question: ['..ooooo..', '.o##+##o.', 'o##ooo##o', '.oo..o##o', '....o##o.', '...o##o..', '...oooo..', '...o##o..', '...oooo..'],
  fire: ['....o....', '...oro...', '..oryro..', '.oryyyro.', 'oryy+yyro', 'ory+++yro', 'orry+yrro', '.orryrro.', '..ooooo..'],
  trophy: ['ooooooooo', 'o*y+yyy*o', 'oo*yyy*oo', '.o*yyy*o.', '..o*y*o..', '...o*o...', '...o*o...', '..o***o..', '.ooooooo.'],
  fist: ['.........', '.o.o.o...', 'o#o#o#oo.', 'o#o#o#o#o', 'o#######o', 'oo######o', 'o#######o', '.o#####o.', '..ooooo..'],
  scissors: ['oo.....oo', 'o#o...o#o', '.o#o.o#o.', '..o#o#o..', '...o*o...', '.ooo.ooo.', 'o##o.o##o', 'o#oo.oo#o', '.oo...oo.'],
  megaphone: ['.......o.', '.....oo#o', '..ooo###o', 'oo######o', 'o#+#####o', 'oo######o', '..ooo###o', '..o#oo#o.', '..ooo.oo.'],
  speech: ['.ooooooo.', 'o#######o', 'o#o#o#o#o', 'o#######o', 'o#######o', '.ooo#ooo.', '...o#o...', '...oo....', '...o.....'],
  burst: ['....o....', '.o..y..o.', '..oyryo..', '.oyr+ryo.', 'oyr+++ryo', '.oyr+ryo.', '..oyryo..', '.o..y..o.', '....o....'],
  antenna: ['o...o...o', '.o.....o.', '..o.o.o..', '....o....', '...o#o...', '...o#o...', '..o###o..', '.o#####o.', 'ooooooooo'],
  barricade: ['.o.....o.', 'o#ooooo#o', 'o#ryryr#o', 'o#ooooo#o', 'o#o...o#o', 'o#ooooo#o', 'o#yryry#o', 'o#ooooo#o', 'oo.....oo'],
  siren: ['.o..o..o.', '..o...o..', '...ooo...', '..orrro..', '.or+rrro.', '.orrrrro.', 'ooooooooo', 'o#######o', 'ooooooooo'],
  shield: ['ooooooooo', 'o#c+ccc#o', 'o#cccc+#o', 'o#ccc+c#o', 'o#ccccc#o', '.o#ccc#o.', '.o#ccc#o.', '..o#c#o..', '...ooo...'],
  sun: ['o...o...o', '.o.ooo.o.', '..oyyyo..', '.oyy+yyo.', 'ooy+yyyoo', '.oyyyyyo.', '..oyyyo..', '.o.ooo.o.', 'o...o...o'],
  hand: ['...o.o...', '..o#o#o..', '.oo#o#oo.', 'o#o#o#o#o', 'o#o#####o', 'o#######o', '.o######o', '..o####o.', '..oooooo.'],
  tag: ['oooo.....', 'o##*o....', 'o#o##o...', 'o####o...', '.o####o..', '..o####o.', '...o####o', '....o##o.', '.....oo..'],
  chartUp: ['......ooo', '.......go', 'o.....ogo', 'o....ogo.', 'o.o.ogo..', 'o.ogog...', 'o..go....', 'o........', 'ooooooooo'],
  eye: ['.........', '..ooooo..', '.o#####o.', 'o##ooo##o', 'o#oc+o##o', 'o##ooo##o', '.o#####o.', '..ooooo..', '.........'],
  arrowUp: ['....o....', '...ogo...', '..ogggo..', '.ogggggo.', 'ooogggooo', '..ogggo..', '..ogggo..', '..ogggo..', '..ooooo..'],
  next: ['.........', '.........', '.ooooooo.', '..ooooo..', '...ooo...', '....o....', '.........', '.........', '.........'],
  arrowDown: ['..ooooo..', '..orrro..', '..orrro..', '..orrro..', 'ooorrrooo', '.orrrrro.', '..orrro..', '...oro...', '....o....'],
} as const;

export type PixelIcon = keyof typeof grids;

const cache = new Map<PixelIcon, string>();

export function pixelIconMarkup(name: PixelIcon): string {
  let markup = cache.get(name);
  if (!markup) {
    const pc = new PixelCanvas(9, 9).grid([...grids[name]], palette);
    markup = pixelCanvasToSvg(pc, `pixelSvg pixelIcon pixelIcon--${name}`);
    cache.set(name, markup);
  }
  return markup;
}

export const pixelIcon = (name: PixelIcon): Element => svgNode(pixelIconMarkup(name));
