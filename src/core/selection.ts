/** Reglas puras de selección estilo RTS: clic, shift, recuadro y grupos de control. */

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Normaliza un recuadro arrastrado en cualquier dirección. */
export function rectFromPoints(ax: number, ay: number, bx: number, by: number): ScreenRect {
  return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
}

export const rectContains = (rect: ScreenRect, x: number, y: number): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

/** Clic simple reemplaza; con shift agrega o quita esa unidad. */
export function clickSelection(current: string[], id: string, additive: boolean): string[] {
  if (!additive) return [id];
  return current.includes(id) ? current.filter((other) => other !== id) : [...current, id];
}

/** Recuadro: reemplaza, o con shift suma lo nuevo sin duplicar. */
export function boxSelection(current: string[], inside: string[], additive: boolean): string[] {
  if (!additive) return inside;
  return [...current, ...inside.filter((id) => !current.includes(id))];
}

export const maxGroups = 9;

export type ControlGroups = Record<number, string[]>;

export function assignGroup(groups: ControlGroups, slot: number, ids: string[]): ControlGroups {
  if (slot < 1 || slot > maxGroups) return groups;
  return { ...groups, [slot]: [...ids] };
}

/** Quita de todos los grupos las unidades que ya no existen. */
export function pruneGroups(groups: ControlGroups, removed: string[]): ControlGroups {
  if (!removed.length) return groups;
  const next: ControlGroups = {};
  for (const [slot, ids] of Object.entries(groups)) {
    const kept = ids.filter((id) => !removed.includes(id));
    if (kept.length) next[Number(slot)] = kept;
  }
  return next;
}
