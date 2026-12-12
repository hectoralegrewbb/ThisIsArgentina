export type UnitRole = 'melee' | 'ranged' | 'tank' | 'structure';

/** Atributos por unidad (GDD §5). Valores de M0 son provisorios hasta el balance de M3. */
export interface UnitDef {
  id: string;
  name: string;
  role: UnitRole;
  hp: number;
  dmg: number;
  range: number;
  speed: number;
  cost: number;
  buildTime: number;
  passive: string;
}

export const roleLabels: Record<UnitRole, string> = {
  melee: 'Cuerpo a cuerpo',
  ranged: 'A distancia',
  tank: 'Tanque',
  structure: 'Estructura',
};

/** Base común de stats por rol; cada facción sobreescribe lo que la distingue. */
export const baseStats: Record<UnitRole, Omit<UnitDef, 'id' | 'name' | 'role' | 'passive'>> = {
  melee: { hp: 120, dmg: 12, range: 1, speed: 1.2, cost: 50, buildTime: 8 },
  ranged: { hp: 80, dmg: 14, range: 4, speed: 1, cost: 60, buildTime: 10 },
  tank: { hp: 450, dmg: 30, range: 3, speed: 0.7, cost: 150, buildTime: 25 },
  structure: { hp: 600, dmg: 0, range: 0, speed: 0, cost: 100, buildTime: 20 },
};

export function makeUnit(
  role: UnitRole,
  id: string,
  name: string,
  passive: string,
  overrides: Partial<UnitDef> = {},
): UnitDef {
  return { id, name, role, passive, ...baseStats[role], ...overrides };
}
