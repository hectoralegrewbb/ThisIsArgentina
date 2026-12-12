import type { UnitDef } from '../units/types';

export type FactionId = 'peronismo' | 'zurdos' | 'liberales' | 'derecha' | 'k';

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  /** Nivel de facción que la desbloquea (1..3). */
  level: number;
  cooldownMs: number;
  icon: string;
}

export interface FactionPalette {
  primary: string;
  secondary: string;
  accent: string;
}

export interface FactionDef {
  id: FactionId;
  name: string;
  identity: string;
  palette: FactionPalette;
  units: { melee: UnitDef; ranged: UnitDef; tank: UnitDef; structure: UnitDef };
  abilities: [AbilityDef, AbilityDef, AbilityDef];
}

export const hexToNumber = (hex: string): number => Number.parseInt(hex.replace('#', ''), 16);
