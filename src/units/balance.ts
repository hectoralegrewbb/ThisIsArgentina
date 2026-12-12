import type { FactionDef } from '../factions/types';
import { traitsOf, type UnitTraits } from './traits';
import { baseStats, type UnitDef } from './types';

/** Aliados que, en promedio, toca un aura o un debuff de área en una pelea típica. */
const alliesInReach = 3;

/**
 * Vida y daño "efectivos": las pasivas se pasan a números comparables (GDD §6.4).
 * El blindaje suma vida; grupo, salpicado, curas, auras y debuffs suman como daño o vida de apoyo.
 * Es una estimación para comparar unidades de un mismo rol, no una simulación.
 */
export function effectiveStats(def: UnitDef, traits: UnitTraits = traitsOf(def.id)): { hp: number; dmg: number } {
  let hp = def.hp;
  let dmg = def.dmg;
  if (traits.armor) hp /= traits.armor;
  if (traits.group) dmg *= 1 + traits.group.max / 2;
  if (traits.splash) dmg *= 1 + traits.splash.ratio * 0.8;
  if (traits.nearStructure) dmg *= 1 + (traits.nearStructure.mult - 1) / 2;
  // Curar a un aliado vale como el daño que le evita recibir.
  if (traits.healOnAttack) dmg += traits.healOnAttack.amount;
  const onHit = traits.onHit;
  if (onHit) {
    const reach = onHit.radius > 0 ? 1.5 : 1;
    if (onHit.stat === 'taken') dmg *= 1 + (onHit.mult - 1) * reach;
    if (onHit.stat === 'dmg') hp *= 1 + (1 - onHit.mult) * reach;
    if (onHit.stat === 'speed') dmg *= 1 + (1 - onHit.mult) * 0.3 * reach;
  }
  const aura = traits.aura;
  if (aura) {
    if (aura.stat === 'dmg') dmg *= 1 + (aura.mult - 1) * alliesInReach;
    if (aura.stat === 'taken') hp *= 1 + (1 - aura.mult) * alliesInReach;
    if (aura.stat === 'speed') dmg *= 1 + (aura.mult - 1) * 0.5 * alliesInReach;
  }
  return { hp, dmg };
}

/**
 * Eficiencia ≈ (DPS × HP) / (Costo^0.7 × Tiempo^0.3). Dentro de un rol todos pegan al mismo ritmo, así que DPS ∝ daño.
 * La fórmula del GDD no mira velocidad ni alcance; acá pesan poco (raíz y potencia 0,3) para que una tropa
 * rápida o de mucho alcance no quede como "floja" solo por eso.
 */
export function efficiency(def: UnitDef): number {
  const { hp, dmg } = effectiveStats(def);
  const base = baseStats[def.role];
  const mobility = base.speed > 0 ? Math.sqrt(def.speed / base.speed) : 1;
  const reach = def.role === 'ranged' ? (def.range / base.range) ** 0.3 : 1;
  return ((dmg * hp) / (def.cost ** 0.7 * def.buildTime ** 0.3)) * mobility * reach;
}

type FighterRole = 'melee' | 'ranged' | 'tank';

/** Promedio de eficiencia de las tropas de siempre de un rol, entre todas las facciones. */
export function roleAverage(factions: readonly FactionDef[], role: FighterRole): number {
  const values = factions.map((faction) => efficiency(faction.units[role]));
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Cuántas veces el promedio de su rol rinde cada tropa nueva (la meta es 0,6 a 1,5). */
export function extraRatios(factions: readonly FactionDef[]): Array<{ id: string; role: FighterRole; ratio: number }> {
  const roles: FighterRole[] = ['melee', 'ranged', 'tank'];
  return roles.flatMap((role) => {
    const average = roleAverage(factions, role);
    return factions.map((faction) => ({ id: faction.extras[role].id, role, ratio: efficiency(faction.extras[role]) / average }));
  });
}
