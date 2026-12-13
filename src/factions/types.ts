import type { UnitDef, UnitRole } from '../units/types';

type FighterRole = Exclude<UnitRole, 'structure'>;

export type FactionId = 'peronismo' | 'zurdos' | 'liberales' | 'derecha' | 'k';

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  /** Nivel de facción que la desbloquea (1..3). */
  level: number;
  cooldownMs: number;
  icon: string;
  /** Cuándo la usa la IA: en plena pelea o apenas está lista. */
  aiUse: 'combat' | 'anytime';
}

export interface FactionPalette {
  primary: string;
  secondary: string;
  accent: string;
}

/** Silueta del edificio en pixel art. */
export type BuildingShape = 'hall' | 'stall' | 'tower' | 'office';

/** Lo que aporta un edificio terminado mientras está en pie (la torreta va en dmg/range). */
export interface BuildingEffect {
  /** Influencia por segundo. */
  income?: number;
  heal?: { perSecond: number; radius: number };
  /** Suma a la velocidad de producción (0.3 = +30%). */
  production?: number;
  /** Resta a la recarga de habilidades (0.2 = −20%). */
  cooldown?: number;
}

export interface BuildingDef extends UnitDef {
  shape: BuildingShape;
  effect: BuildingEffect;
}

/** Ventaja de un líder durante toda la partida. Los multiplicadores valen 1 si faltan. */
export interface LeaderBonus {
  hp?: Partial<Record<FighterRole, number>>;
  dmg?: Partial<Record<FighterRole, number>>;
  /** Influencia extra por segundo. */
  income?: number;
  /** Multiplica el precio de las tropas. */
  cost?: number;
  /** Multiplica la velocidad de producción. */
  production?: number;
  /** Multiplica la recarga de habilidades. */
  cooldown?: number;
  /** Influencia extra al empezar. */
  startInfluence?: number;
}

/**
 * Líder de facción: un guiño a una figura conocida, siempre con nombre paródico,
 * sin nombre real ni cara. Da una ventaja concreta y dice su frase al arrancar.
 */
export interface LeaderDef {
  id: string;
  name: string;
  icon: string;
  /** Quién es, en una o dos frases de sátira, para la pantalla de elección. */
  blurb: string;
  /** La ventaja en una frase corta, para la pantalla de elección. */
  perk: string;
  quote: string;
  bonus: LeaderBonus;
}

export interface FactionDef {
  id: FactionId;
  name: string;
  identity: string;
  palette: FactionPalette;
  units: { melee: UnitDef; ranged: UnitDef; tank: UnitDef; structure: UnitDef };
  /** Las tres tropas de M3: terrestre, distancia y blindado nuevos (GDD §6.4). */
  extras: { melee: UnitDef; ranged: UnitDef; tank: UnitDef };
  abilities: [AbilityDef, AbilityDef, AbilityDef];
  /** Los tres edificios de la facción; el primero es también `units.structure`. */
  buildings: [BuildingDef, BuildingDef, BuildingDef];
  leaders: [LeaderDef, LeaderDef, LeaderDef];
  /** Frase corta para la pantalla de elección (tono de sátira, sin ataques personales). */
  motto: string;
  /** Cómo juega la IA con esta facción: mezcla de producción buscada. */
  aiMix: { melee: number; ranged: number; tank: number };
}

export const hexToNumber = (hex: string): number => Number.parseInt(hex.replace('#', ''), 16);

/** Edificio de facción a partir de los stats base de estructura. */
export const makeBuilding = (unit: UnitDef, shape: BuildingShape, effect: BuildingEffect): BuildingDef => ({ ...unit, shape, effect });
