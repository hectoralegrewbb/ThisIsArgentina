import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { isUnlocked, kindOf, kindRole, kindsOfRole, troopDef, troopKinds } from '../src/units/troops';
import { unitTraits } from '../src/units/traits';

const all = Object.values(factions);

describe('tropas de M3', () => {
  it('cada facción tiene 6 tropas distintas y cada una comparte rol con su par de siempre', () => {
    for (const faction of all) {
      const ids = troopKinds.map((kind) => troopDef(faction, kind).id);
      expect(new Set(ids).size, faction.id).toBe(6);
      for (const kind of troopKinds) {
        expect(troopDef(faction, kind).role).toBe(kindRole(kind));
        expect(kindOf(faction, troopDef(faction, kind).id)).toBe(kind);
      }
    }
  });

  it('las nuevas tienen su pasiva cargada (salvo las que se distinguen solo por sus números)', () => {
    const statsOnly = new Set(['honderoDelBarrio', 'repartidorDeApp']);
    for (const faction of all)
      for (const role of ['melee', 'ranged', 'tank'] as const) {
        const id = faction.extras[role].id;
        if (!statsOnly.has(id)) expect(unitTraits[id], id).toBeDefined();
      }
  });

  it('se abren por nivel: a pie en N1, blindado en N2', () => {
    expect(isUnlocked('meleeAlt', 0)).toBe(false);
    expect(isUnlocked('rangedAlt', 1)).toBe(true);
    expect(isUnlocked('tankAlt', 1)).toBe(false);
    expect(isUnlocked('tankAlt', 2)).toBe(true);
    expect(kindsOfRole('tank')).toEqual(['tank', 'tankAlt']);
  });
});
