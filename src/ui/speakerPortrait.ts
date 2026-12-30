import type { FactionId } from '../factions/types';
import type { SpeakerIcon } from '../story/missionScript';
import { drawHeroStrip } from '../world/pixel/heroArt';
import { heroLooks, type HeroId } from '../world/pixel/heroLooks';
import { personFrame } from '../world/pixel/unitArt';
import { PixelCanvas } from '../world/pixel/pixelCanvas';
import { drawLeaderPortrait } from '../world/pixel/leaderArt';
import { cropCanvas, pixelCanvasToSvg, svgNode } from './pixelSvg';

/** Lado del retrato de diálogo: héroes y líderes con el mismo tamaño de pixel. */
export const bustSize = 18;

/**
 * Recorta un busto de `size` × `size` centrado en la cabeza: busca los pixeles de las primeras
 * `headRows` filas con dibujo (dentro de `frameWidth`) y centra el recorte ahí.
 */
function bust(art: PixelCanvas, frameWidth: number, headRows: number, size = bustSize): PixelCanvas {
  let top = -1;
  let minX = frameWidth;
  let maxX = 0;
  for (let y = 0; y < art.height && (top < 0 || y < top + headRows); y += 1)
    for (let x = 0; x < frameWidth; x += 1)
      if (art.alphaAt(x, y)) {
        if (top < 0) top = y;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
      }
  const x = Math.round((minX + maxX + 1) / 2 - size / 2);
  return cropCanvas(art, x, Math.max(0, top), size, size);
}

/** Busto de un héroe: la cabeza con lo que lleva puesto, recortada del primer frame del juego. */
export function heroBust(id: HeroId): PixelCanvas {
  return bust(drawHeroStrip(id), personFrame.width, 9);
}

/** De qué facción es quien habla: su color va en el cartelito con el nombre. */
export function speakerFaction(icon: SpeakerIcon): FactionId {
  const [kind, id] = icon.split(':');
  return kind === 'hero' ? heroLooks[id as HeroId].faction : (id as FactionId);
}

/** Dibujo pixel de un retrato de diálogo (sin DOM, para probarlo). */
export function speakerArt(icon: SpeakerIcon): PixelCanvas {
  const [kind, a, b] = icon.split(':');
  if (kind === 'hero') return heroBust(a as HeroId);
  const portrait = drawLeaderPortrait(a as FactionId, b);
  return bust(portrait, portrait.width, 24, 26);
}

const cache = new Map<string, string>();

/** Retrato del que habla en el modo historia, como SVG nítido (nunca un emoji). */
export function speakerPortrait(icon: SpeakerIcon): Element {
  let markup = cache.get(icon);
  if (!markup) {
    const art = speakerArt(icon);
    markup = pixelCanvasToSvg(art, `speakerPortrait${art.width > bustSize ? ' speakerPortrait--leader' : ''}`);
    cache.set(icon, markup);
  }
  return svgNode(markup);
}
