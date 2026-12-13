import type { Team } from '../core/teams';
import type { BuildingEffect, FactionDef } from '../factions/types';
import { matchRules } from '../match/rules';
import { makeUnit, type UnitDef } from './types';

/** Lo que se puede hacer desde la ficha del edificio con un toque. */
export type BuildingAction = 'produce' | 'shop';

export interface BuildingInfo {
  /** Para qué sirve, en una frase. */
  purpose: string;
  /** Lo que aporta mientras está en pie, una línea por cosa. */
  perks: string[];
  /** Qué podés hacer con él, en palabras. */
  tip: string | null;
  actions: BuildingAction[];
}

const commandCenterPrefix = 'centroDeMando:';

export const isCommandCenter = (defId: string): boolean => defId.startsWith(commandCenterPrefix);

/** El Centro de Mando de una facción: la base, con su torreta. */
export const commandCenterDef = (faction: FactionDef): UnitDef =>
  makeUnit('structure', `${commandCenterPrefix}${faction.id}`, 'Centro de Mando', 'Produce unidades y defiende con su torreta', {
    hp: matchRules.commandCenterHp,
    dmg: matchRules.commandCenterTurret.dmg,
    range: matchRules.commandCenterTurret.range,
  });

export interface BuildingContext {
  team: Team;
  /** De tu lado sin ser tuyo (el aliado del 2 vs 2). */
  ally?: boolean;
  built: boolean;
  hpRatio: number;
}

/** El efecto del edificio de una facción (el Centro de Mando no tiene: su torreta va en dmg). */
export function effectOf(faction: FactionDef, defId: string): BuildingEffect {
  return faction.buildings.find((building) => building.id === defId)?.effect ?? {};
}

const percent = (value: number): string => `${Math.round(value * 100)}%`;

/** Las ventajas del edificio en frases cortas, de su def y su efecto. */
export function buildingPerks(def: UnitDef, effect: BuildingEffect): string[] {
  const perks: string[] = [];
  if (effect.income) perks.push(`+${effect.income} de Influencia por segundo`);
  if (effect.heal) perks.push(`Cura ${effect.heal.perSecond} de vida por segundo a tu tropa a ${effect.heal.radius} casillas`);
  if (effect.production) perks.push(`Tus tropas salen ${percent(effect.production)} más rápido`);
  if (effect.cooldown) perks.push(`Habilidades listas ${percent(effect.cooldown)} antes`);
  if (def.dmg > 0) perks.push(`Torreta: ${def.dmg} de daño a ${def.range} casillas`);
  return perks;
}

/**
 * Ficha de un edificio: para qué sirve, qué aporta y qué podés hacer con él,
 * según sea tuyo o del rival, esté en obra o golpeado.
 */
export function buildingInfo(def: UnitDef, effect: BuildingEffect, context: BuildingContext): BuildingInfo {
  const base = isCommandCenter(def.id);
  const purpose = base ? 'Tu base: produce tropas y defiende con su torreta. Si cae, se pierde la partida.' : def.passive;
  const perks = buildingPerks(def, effect);
  if (context.team !== 'player' && context.ally) {
    return {
      purpose: base ? 'La base de tu aliado: si cae, te quedás solo contra los dos.' : def.passive,
      perks,
      tip: 'Lo maneja tu aliado. Si lo atacan, mandá tropas a cubrirlo.',
      actions: [],
    };
  }
  if (context.team !== 'player') {
    return {
      purpose: base ? 'La base rival: produce sus tropas. Derribala y ganás.' : def.passive,
      perks,
      tip: 'Para atacarlo, elegí tropas y tocalo.',
      actions: [],
    };
  }
  if (!context.built) return { purpose, perks, tip: 'En obra: empieza a dar sus ventajas cuando se termina.', actions: [] };
  const tip = context.hpRatio < 1
    ? 'Golpeado: elegí tropas y tocalo para repararlo. Solo se arregla de a poco si nadie lo ataca.'
    : base
      ? 'Desde acá producís tropas y comprás mejoras.'
      : null;
  return { purpose, perks, tip, actions: base ? ['produce', 'shop'] : [] };
}
