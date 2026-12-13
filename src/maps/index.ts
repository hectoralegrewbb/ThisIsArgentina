import { bancoCentral } from './bancoCentral';
import { casaRosadaAdentro } from './casaRosadaAdentro';
import { cordoba } from './cordoba';
import { monumentoBandera } from './monumentoBandera';
import { nueveDeJulio } from './nueveDeJulio';
import { plazaDeMayo } from './plazaDeMayo';
import { enlargeMap } from './enlarge';
import { crowdedMap } from './crowded';
import { isCrowded, type MatchMode } from '../core/teams';
import { ministerio } from './story/ministerio';
import { plazaCongreso } from './story/plazaCongreso';
import { puentePueyrredon } from './story/puentePueyrredon';
import { rutaPampa } from './story/rutaPampa';
import type { MapDef } from './types';

/**
 * Todos los mapas en el orden del selector (el bonus va último). Se escriben en 24×24 y se juegan
 * un 20% más grandes, con lugar para los recolectables.
 */
export const baseMaps: MapDef[] = [plazaDeMayo, nueveDeJulio, casaRosadaAdentro, monumentoBandera, cordoba, bancoCentral];

export const allMaps: MapDef[] = baseMaps.map((map) => enlargeMap(map));

/** Los mismos mapas para tres o cuatro bandos: más grandes, cuatro esquinas y más banderas. */
const crowdedMaps: MapDef[] = baseMaps.map((map) => crowdedMap(map));

export const defaultMapId = allMaps[0].id;

/** Mapa por id; si no existe (por ejemplo, un id viejo guardado) vuelve a Plaza de Mayo. */
/** Nombre del objetivo con mayúscula, para abrir una frase ("La Casa Rosada"). */
export const objectiveTitle = (map: MapDef): string => map.objective.name.charAt(0).toUpperCase() + map.objective.name.slice(1);

/** Mapas que solo usa el modo historia: no aparecen en el selector. */
export const storyMaps: MapDef[] = [puentePueyrredon, rutaPampa, plazaCongreso, ministerio].map((map) => enlargeMap(map));

export const getMap = (id: string | null | undefined): MapDef =>
  allMaps.find((map) => map.id === id) ?? storyMaps.find((map) => map.id === id) ?? allMaps[0];

/** Mapa de una partida libre: con varios bandos, su versión grande. */
export const getMatchMap = (id: string | null | undefined, mode: MatchMode): MapDef =>
  isCrowded(mode) ? (crowdedMaps.find((map) => map.id === id) ?? crowdedMaps[0]) : getMap(id);
