import type { CityBlock } from '../../maps/types';
import { drawBarrio } from './city/barrioArt';
import { drawCivic } from './city/civicArt';
import { drawWall } from './city/wallArt';
import { type IsoArt } from './groundArt';

/** Manzana que encuadra el mapa: no se pisa, solo da contexto de ciudad. */
export function drawBlockArt(block: CityBlock, seed: number): IsoArt {
  switch (block.style) {
    case 'colonial':
    case 'office':
      return drawBarrio(block, seed);
    case 'wall':
      return drawWall(block, seed);
    default:
      return drawCivic({ ...block, style: block.style }, seed);
  }
}
