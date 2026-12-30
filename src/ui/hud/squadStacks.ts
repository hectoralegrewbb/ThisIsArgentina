import type { SelectedUnit } from '../../core/gameState';

/** Tropas elegidas del mismo tipo, juntas: en la vereda ocupan un solo lugar con su cantidad. */
export interface SquadStack {
  defId: string;
  units: SelectedUnit[];
}

/** Agrupa la selección por tipo, en el orden en que aparece cada uno. */
export function stackSelection(selection: readonly SelectedUnit[]): SquadStack[] {
  const byDef = new Map<string, SquadStack>();
  for (const unit of selection) {
    const stack = byDef.get(unit.defId);
    if (stack) stack.units.push(unit);
    else byDef.set(unit.defId, { defId: unit.defId, units: [unit] });
  }
  return [...byDef.values()];
}

/** Vida del montón: el promedio, que es lo que dice cuánto aguanta todavía. */
export const stackHealth = ({ units }: SquadStack): number => units.reduce((sum, unit) => sum + unit.hpRatio, 0) / Math.max(1, units.length);

export const isFighting = ({ units }: SquadStack): boolean => units.some((unit) => unit.status === 'Combatiendo');

/** Qué está haciendo el grupo, en una frase. */
export function squadStatus(selection: readonly SelectedUnit[]): string {
  const fighting = selection.filter((unit) => unit.status === 'Combatiendo').length;
  if (fighting) return `${fighting} combatiendo`;
  return selection[0]?.status ?? '';
}
