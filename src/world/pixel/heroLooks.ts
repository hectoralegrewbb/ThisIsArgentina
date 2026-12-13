import type { FactionId } from '../../factions/types';
import type { Headgear } from './factionLooks';
import type { TroopProp } from './troopLooks';

/**
 * Héroes del modo historia (GDD §7.2, regla de protagonistas): cada personaje es de una facción
 * (se dibuja con sus colores) y tiene un dibujo propio que no aparece en el modo libre.
 * Se arman sobre el cuerpo de siempre y le suman lo que los hace reconocibles de lejos.
 */
export type HeroId =
  | 'rulo'
  | 'ruloCanas'
  | 'rulito'
  | 'tiaPocha'
  | 'donaChela'
  | 'comisario'
  | 'patrona'
  | 'remarcador'
  | 'ministro'
  | 'vendedora'
  | 'dormilon'
  | 'enfermera'
  | 'ministroAmigable'
  | 'padrino'
  | 'ajustador'
  | 'contadora'
  | 'nieta'
  | 'lentisimo'
  | 'cosecha'
  | 'desempatador'
  | 'hinchada'
  | 'relator'
  | 'cronista'
  | 'cordobes'
  | 'mayordomo';

/** Detalles que se dibujan encima del cuerpo. */
export type HeroExtra = 'curls' | 'mustache' | 'bun' | 'apron' | 'rollers' | 'strawHat' | 'kepi' | 'visor' | 'tie' | 'glasses' | 'freckles' | 'tags' | 'poncho' | 'bandana' | 'nightcap' | 'nurseCap' | 'grin' | 'sunglasses' | 'mane' | 'jersey' | 'pigtails';

/** Lo que llevan en la mano y no tiene ninguna tropa del modo libre. */
export type HeroItem = 'ladle' | 'cacerola' | 'labelGun' | 'mate' | 'chori' | 'pillow' | 'syringe' | 'clipboard' | 'vaccineBox' | 'chainsaw' | 'calculator' | 'flag';

export interface HeroLook {
  /** Facción a la que pertenece: pone los colores y se lee en su ficha. */
  faction: FactionId;
  headgear: Headgear;
  hair: number;
  pants: number;
  /** Prop de base (el brazo y el gesto); los ítems propios van encima. */
  prop: TroopProp;
  /** Índice de bodyTypes. */
  body: number;
  /** Ropa propia en lugar de la camiseta de la facción (traje, uniforme). */
  shirt?: number;
  extras: HeroExtra[];
  item?: HeroItem;
  /** Su lugar en la facción, para la ficha ("Zurdos · el bombo de la columna"). */
  role: string;
}

export const heroLooks: Record<HeroId, HeroLook> = {
  rulo: { faction: 'zurdos', headgear: 'hair', hair: 0x2a1a12, pants: 0x3d3d46, prop: 'bombo', body: 6, extras: ['curls'], role: 'el bombo de la columna' },
  ruloCanas: { faction: 'zurdos', headgear: 'hair', hair: 0xd8d4cc, pants: 0x3d3d46, prop: 'bombo', body: 2, extras: ['curls', 'mustache'], role: 'el bombo de siempre, con canas' },
  rulito: { faction: 'zurdos', headgear: 'hair', hair: 0x1f1714, pants: 0x4a5a8a, prop: 'bombo', body: 4, extras: ['curls', 'freckles'], role: 'primer bombo, primera marcha' },
  tiaPocha: { faction: 'zurdos', headgear: 'hair', hair: 0xb9b4ac, pants: 0x5b4a3c, prop: 'fist', body: 5, extras: ['bun', 'apron'], item: 'ladle', role: 'la olla del barrio' },
  donaChela: { faction: 'zurdos', headgear: 'hair', hair: 0x8a4b2a, pants: 0x6a4f7a, prop: 'fist', body: 1, extras: ['rollers', 'apron'], item: 'cacerola', role: 'la cacerola más fuerte del barrio' },
  comisario: { faction: 'derecha', headgear: 'hair', hair: 0x2b2018, pants: 0x1f2a44, prop: 'baton', body: 2, shirt: 0x2b3a5c, extras: ['kepi', 'mustache'], role: 'el que da las órdenes' },
  patrona: { faction: 'liberales', headgear: 'hair', hair: 0x7a5534, pants: 0x5b4a3c, prop: 'fist', body: 3, extras: ['strawHat', 'poncho'], item: 'mate', role: 'manda desde el silo' },
  remarcador: { faction: 'liberales', headgear: 'hair', hair: 0x3b2a20, pants: 0x262b3a, prop: 'fist', body: 6, extras: ['visor', 'tags'], item: 'labelGun', role: 'la pistola de etiquetas' },
  ministro: { faction: 'k', headgear: 'hair', hair: 0x9a958c, pants: 0x2e3340, prop: 'briefcase', body: 2, shirt: 0x4a4f5c, extras: ['tie', 'glasses'], role: 'retiene lo que puede' },
  vendedora: { faction: 'peronismo', headgear: 'hair', hair: 0x3a2418, pants: 0x4a3a2c, prop: 'fist', body: 5, extras: ['bandana', 'apron'], item: 'chori', role: 'la parrilla de la plaza' },
  dormilon: { faction: 'derecha', headgear: 'hair', hair: 0x6b6158, pants: 0x262b3a, prop: 'fist', body: 2, shirt: 0x3a3f52, extras: ['nightcap', 'tie'], item: 'pillow', role: 'duerme en su banca' },
  enfermera: { faction: 'peronismo', headgear: 'hair', hair: 0x4a2c1c, pants: 0x5fb3b8, prop: 'fist', body: 3, shirt: 0xe9f4f6, extras: ['nurseCap', 'bun'], item: 'syringe', role: 'la guardia del hospital' },
  ministroAmigable: { faction: 'k', headgear: 'hair', hair: 0xb8b2a8, pants: 0x262b3a, prop: 'fist', body: 4, shirt: 0x3a4458, extras: ['tie', 'grin'], item: 'vaccineBox', role: 'reparte turnos a los amigos' },
  padrino: { faction: 'k', headgear: 'hair', hair: 0x1f1a17, pants: 0x1f1f26, prop: 'fist', body: 6, shirt: 0x2a2a30, extras: ['sunglasses', 'mustache'], item: 'clipboard', role: 'tiene la lista' },
  ajustador: { faction: 'liberales', headgear: 'hair', hair: 0x5a3a22, pants: 0x1f1f26, prop: 'fist', body: 6, shirt: 0x2a2420, extras: ['mane'], item: 'chainsaw', role: 'corta todo lo que ve' },
  nieta: { faction: 'zurdos', headgear: 'hair', hair: 0x3a2418, pants: 0x1f2a44, prop: 'fist', body: 7, shirt: 0x74acdf, extras: ['jersey', 'pigtails'], item: 'flag', role: 'la nieta de Rulo, en hombros' },
  contadora: { faction: 'liberales', headgear: 'hair', hair: 0x2a1a14, pants: 0x2e3340, prop: 'fist', body: 3, shirt: 0x3a5a4a, extras: ['bun', 'glasses'], item: 'calculator', role: 'licúa todo en el Excel' },
  lentisimo: { faction: 'derecha', headgear: 'hair', hair: 0xe8e4dc, pants: 0x262b3a, prop: 'fist', body: 2, shirt: 0x2e3340, extras: ['glasses', 'tie'], role: 'el presidente que no se entera' },
  cosecha: { faction: 'liberales', headgear: 'hair', hair: 0x6b4a2c, pants: 0x4a5a8a, prop: 'fist', body: 2, shirt: 0x8a6a3a, extras: ['strawHat', 'mustache', 'bandana'], item: 'flag', role: 'arriba del tractor' },
  desempatador: { faction: 'derecha', headgear: 'hair', hair: 0x8a8278, pants: 0x262b3a, prop: 'fist', body: 0, shirt: 0x3a3f52, extras: ['tie', 'glasses', 'mustache'], role: 'el voto que desempata' },
  hinchada: { faction: 'peronismo', headgear: 'hair', hair: 0x2a1a12, pants: 0x1f1f26, prop: 'fist', body: 0, extras: ['jersey', 'bandana'], item: 'flag', role: 'canta los noventa minutos' },
  relator: { faction: 'k', headgear: 'hair', hair: 0x3a2a20, pants: 0x2e3340, prop: 'fist', body: 6, shirt: 0x8a3a2a, extras: ['glasses', 'mustache'], role: 'grita el gol como nadie' },
  cronista: { faction: 'peronismo', headgear: 'hair', hair: 0x9a958c, pants: 0x3d3d46, prop: 'fist', body: 4, shirt: 0x5a4a3a, extras: ['glasses', 'tie'], item: 'clipboard', role: 'cuenta el camino por la radio' },
  cordobes: { faction: 'liberales', headgear: 'hair', hair: 0x3a2418, pants: 0x4a3a2c, prop: 'fist', body: 0, extras: ['curls', 'mustache'], item: 'mate', role: 'vecino del Cabildo, con tonada' },
  mayordomo: { faction: 'peronismo', headgear: 'hair', hair: 0xd8d4cc, pants: 0x1f1f26, prop: 'fist', body: 6, shirt: 0x1f1f26, extras: ['tie', 'mustache'], role: 'abre las puertas de la Rosada' },
};

export const heroIds = Object.keys(heroLooks) as HeroId[];
