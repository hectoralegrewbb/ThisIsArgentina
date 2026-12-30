import type { ObjectiveArt } from '../../maps/types';
import { PixelCanvas } from '../../world/pixel/pixelCanvas';
import { pixelCanvasToSvg, svgNode } from '../pixelSvg';

/** Lo que se pelea en cada mapa, en 11×9 pixeles: va al medio de la barra de partida. */
export const objectiveIconSize = { width: 11, height: 9 } as const;

const palette = { o: 0x1a1c2c, p: 0xf6c6cb, P: 0xcd7e88, w: 0xf4f1ea, s: 0xc9c3b4, g: 0x9aa1b0, G: 0x4b5263, y: 0xf6c445, c: 0x74acdf, r: 0xe2453c, v: 0x4f9b7c, V: 0x3a7a61 };

const grids: Record<ObjectiveArt, readonly string[]> = {
  casaRosada: ['....oyo....', '...opppo...', '.ooopppooo.', 'opppppppppo', 'opoPoPoPopo', 'opppppppppo', 'opoPoPoPopo', 'opppPoPpppo', 'ooooooooooo'],
  obelisco: ['.....o.....', '....owo....', '....owo....', '....owo....', '...owwso...', '...owwso...', '...owwso...', '..owwwsso..', '..ooooooo..'],
  sillon: ['...ooooo...', '..oyyyyyo..', '..oyrrryo..', '..oyrrryo..', '.ooyrrryoo.', '.oyorrroyo.', '.oyrrrrryo.', '.ooooooooo.', '..oyo.oyo..'],
  monumentoBandera: ['.....o.....', '....oyo....', '....owo....', '....owo....', '....owo....', '..ooowooo..', '.owwwwwwwo.', 'owwswwwswwo', 'ooooooooooo'],
  cabildo: ['.....o.....', '....oro....', '....owo....', '.oooowoooo.', 'orrrrrrrrro', 'owwwwwwwwwo', 'owowowowowo', 'owowowowowo', 'ooooooooooo'],
  boveda: ['...ooooo...', '..ogggggo..', '.oggyyyggo.', '.ogyGgGygo.', '.ogygyygyo.', '.ogyGgGygo.', '.oggyyyggo.', '..ogggggo..', '...ooooo...'],
  congreso: ['.....y.....', '....ooo....', '...ovvvo...', '..ovvvvVo..', '..owwwwso..', 'ooowwwwsooo', 'owowowowowo', 'owowowowowo', 'ooooooooooo'],
  movilTele: ['........o..', '.......oro.', '........o..', 'oooooooooo.', 'owwwwwwwoco', 'owwrrwwwoco', 'owwwwwwwwwo', 'ooGoooooGoo', '..o.....o..'],
  cartel: ['ooooooooooo', 'ovvvvvvvvvo', 'ovwwvwwwwvo', 'ovvvvvvvvvo', 'ovwwwwvwwvo', 'ooooooooooo', '..ogo.ogo..', '..ogo.ogo..', '..ogo.ogo..'],
};

const cache = new Map<ObjectiveArt, string>();

export function objectiveIcon(art: ObjectiveArt): Element {
  let markup = cache.get(art);
  if (!markup) {
    markup = pixelCanvasToSvg(new PixelCanvas(objectiveIconSize.width, objectiveIconSize.height).grid([...grids[art]], palette), 'pixelSvg objectiveIcon');
    cache.set(art, markup);
  }
  return svgNode(markup);
}
