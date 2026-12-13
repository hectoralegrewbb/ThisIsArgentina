import { PixelCanvas, type Rgb } from '../pixel/pixelCanvas';
import { emoteKinds, type EmoteKind } from './emoteDirector';

/**
 * Globos de emociones en pixel art, a la manera de «Animated emote bubbles» de Romain Oltra (CC0):
 * globo blanco con borde oscuro y colita, y un ícono de 9×7 adentro. Tira horizontal:
 * pop0, pop1 (aparecer) y después un frame por ícono.
 */
export const emoteFrame = { width: 13, height: 13 } as const;
export const emoteFrameNames: readonly string[] = ['pop0', 'pop1', ...emoteKinds];

const palette: Record<string, Rgb> = {
  'o': 0x1a1c2c,
  'w': 0xf4f6fb,
  's': 0xc9cede,
  'r': 0xe2453c,
  '+': 0xffffff,
  'b': 0x3a6fd8,
  'k': 0x1a1c2c,
  'y': 0xf6b40e,
  'g': 0x5aaa3c,
  'n': 0x8a5a2b,
  'c': 0x74acdf,
};

const bubble = [
  '..ooooooooo..',
  '.owwwwwwwwwo.',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  'owwwwwwwwwwwo',
  '.ossssssssso.',
  '..ooowsoooo..',
  '....oo.......',
];

const popFrames = [
  ['..ooo', '..owo', '..ooo'],
  ['.ooooooo.', 'owwwwwwwo', 'owwwwwwwo', 'owwwwwwwo', '.osssssso', '..owoooo.', '..oo.....'],
] as const;

/** Íconos de 9×7 que van dentro del globo. */
const icons: Record<EmoteKind, readonly string[]> = {
  heart: ['.rr...rr.', 'r+rr.rrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'],
  alert: ['...rrr...', '...rrr...', '...rrr...', '...rrr...', '....r....', '.........', '...rrr...'],
  question: ['..bbbbb..', '.bb...bb.', '.....bb..', '....bb...', '....bb...', '.........', '....bb...'],
  dots: ['.........', '.........', '.........', 'kk..k..kk', 'kk..k..kk', '.........', '.........'],
  music: ['...kkkkkk', '...k....k', '...k....k', '.kkk..kkk', 'kkkk.kkkk', '.kk...kk.', '.........'],
  laugh: ['.........', '.k.....k.', 'k.k...k.k', '.........', '.kkkkkkk.', '..krrrk..', '...kkk...'],
  sweat: ['....b....', '...bbb...', '..bbbbb..', '..bb+bb..', '..bbbbb..', '...bbb...', '.........'],
  tear: ['.........', 'kk.....kk', '.........', '.b.......', 'bbb.kkk..', '.b.k...k.', '.........'],
  star: ['....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '.yy...yy.', '.y.....y.'],
  angry: ['..r...r..', '.rr...rr.', 'rrr...rrr', '.........', 'rrr...rrr', '.rr...rr.', '..r...r..'],
  idea: ['...yyy...', '..yyyyy..', '..y+yyy..', '..yyyyy..', '...yyy...', '...kkk...', '....k....'],
  mate: ['......s..', '.....s...', '.gggsggg.', '.nnnnnnn.', '.nnnnnnn.', '..nnnnn..', '...nnn...'],
  choripan: ['.........', '.........', '..nnnnn..', '.nrrrrrn.', 'nnnnnnnnn', '.nnnnnnn.', '.........'],
  flag: ['ccccccccc', 'ccccccccc', 'sssssssss', 'ssssyssss', 'sssssssss', 'ccccccccc', 'ccccccccc'],
};

export function drawEmoteStrip(): PixelCanvas {
  const { width, height } = emoteFrame;
  const strip = new PixelCanvas(width * emoteFrameNames.length, height);
  popFrames.forEach((rows, i) => strip.grid([...rows], palette, i * width + 2, height - rows.length));
  emoteKinds.forEach((kind, i) => {
    const x = (i + popFrames.length) * width;
    strip.grid(bubble, palette, x, 0).grid([...icons[kind]], palette, x + 2, 2);
  });
  return strip;
}
