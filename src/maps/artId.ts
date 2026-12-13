import type { MapDef } from './types';

/**
 * Nombre del arte de un mapa en la caché de texturas. El mismo mapa se juega en dos tamaños
 * (mano a mano y varios bandos), así que el tamaño va en el nombre: si no, al girar o al cambiar
 * de modo se reusaba el suelo o las manzanas del otro tamaño y quedaban cosas afuera del piso.
 */
export const mapArtId = (map: Pick<MapDef, 'id' | 'cols' | 'rows'>): string => `${map.id}:${map.cols}x${map.rows}`;
