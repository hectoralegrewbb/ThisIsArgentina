import { bancoCentral } from './bancoCentral';
import { casaRosadaAdentro } from './casaRosadaAdentro';
import { cordoba } from './cordoba';
import { monumentoBandera } from './monumentoBandera';
import { nueveDeJulio } from './nueveDeJulio';
import { plazaDeMayo } from './plazaDeMayo';
import type { MapDef } from './types';

/** Todos los mapas en el orden del selector (el bonus va último). */
export const allMaps: MapDef[] = [plazaDeMayo, nueveDeJulio, casaRosadaAdentro, monumentoBandera, cordoba, bancoCentral];

export const defaultMapId = plazaDeMayo.id;

/** Mapa por id; si no existe (por ejemplo, un id viejo guardado) vuelve a Plaza de Mayo. */
/** Nombre del objetivo con mayúscula, para abrir una frase ("La Casa Rosada"). */
export const objectiveTitle = (map: MapDef): string => map.objective.name.charAt(0).toUpperCase() + map.objective.name.slice(1);

export const getMap = (id: string | null | undefined): MapDef => allMaps.find((map) => map.id === id) ?? plazaDeMayo;
