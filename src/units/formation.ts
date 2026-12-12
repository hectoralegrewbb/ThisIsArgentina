import type { GridPoint } from '../maps/types';

/**
 * Casilleros de formación alrededor de un destino: grilla casi cuadrada y centrada,
 * para que un grupo no termine apilado en un solo punto.
 */
export function formationSlots(count: number, center: GridPoint, spacing = 0.8): GridPoint[] {
  const side = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / side);
  const slots: GridPoint[] = [];
  for (let i = 0; i < count; i += 1) {
    const r = Math.floor(i / side);
    const inRow = r === rows - 1 ? count - r * side : side;
    const c = i % side;
    slots.push({
      col: center.col + (c - (inRow - 1) / 2) * spacing,
      row: center.row + (r - (rows - 1) / 2) * spacing,
    });
  }
  return slots;
}

/** Asigna a cada unidad el casillero libre más cercano (greedy, alcanza para grupos de RTS). */
export function assignSlots<T extends { pos: GridPoint }>(units: T[], slots: GridPoint[]): Array<{ unit: T; slot: GridPoint }> {
  const free = [...slots];
  const ordered = [...units].sort((a, b) => distanceToCentroid(b, slots) - distanceToCentroid(a, slots));
  return ordered.map((unit) => {
    let best = 0;
    for (let i = 1; i < free.length; i += 1) {
      if (distance(unit.pos, free[i]) < distance(unit.pos, free[best])) best = i;
    }
    return { unit, slot: free.splice(best, 1)[0] };
  });
}

const distance = (a: GridPoint, b: GridPoint): number => Math.hypot(a.col - b.col, a.row - b.row);

function distanceToCentroid(unit: { pos: GridPoint }, slots: GridPoint[]): number {
  const col = slots.reduce((sum, s) => sum + s.col, 0) / slots.length;
  const row = slots.reduce((sum, s) => sum + s.row, 0) / slots.length;
  return distance(unit.pos, { col, row });
}
