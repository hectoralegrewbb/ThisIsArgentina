import { describe, expect, it } from 'vitest';
import { CureField, cureRules } from '../src/story/cureField';

const unit = (id: string, col: number, row: number, hp = 50) => ({ id, pos: { col, row }, hp, maxHp: 100 });

describe('curas con lore', () => {
  it('la milanesa cura a los de alrededor una sola vez', () => {
    const field = new CureField();
    field.add('milanesa', { col: 5, row: 5 });
    const events = field.step(0.25, [unit('a', 5, 5.5), unit('b', 7, 5), unit('c', 12, 12)], 0);
    const heals = events.filter((e) => e.type === 'heal');
    expect(heals.map((e) => e.type === 'heal' && e.unitId)).toEqual(['a', 'b']);
    expect(events.some((e) => e.type === 'eaten')).toBe(true);
    expect(field.list()).toHaveLength(0);
    expect(field.step(0.25, [unit('a', 5, 5)], 0)).toHaveLength(0);
  });

  it('nadie la agarra si no llega', () => {
    const field = new CureField();
    field.add('choripan', { col: 5, row: 5 });
    expect(field.step(1, [unit('a', 8, 5)], 0)).toHaveLength(0);
  });

  it('el kiosco vuelve a tener después de un rato', () => {
    const field = new CureField();
    field.add('kiosk', { col: 5, row: 5 });
    expect(field.step(0.25, [unit('a', 5, 5)], 0).some((e) => e.type === 'eaten')).toBe(true);
    expect(field.step(cureRules.kioskRestock - 1, [unit('a', 5, 5)], 0).some((e) => e.type === 'eaten')).toBe(false);
    expect(field.step(1, [], 0).some((e) => e.type === 'restock')).toBe(true);
    expect(field.step(0.25, [unit('a', 5, 5)], 0).some((e) => e.type === 'eaten')).toBe(true);
  });

  it('el hospital cura y devuelve una caída por cada rato ocupado', () => {
    const field = new CureField();
    field.add('hospital', { col: 5, row: 5 });
    const inside = [unit('a', 6, 5)];
    expect(field.step(1, inside, 2).some((e) => e.type === 'heal')).toBe(true);
    let revived = 0;
    for (let t = 1; t < cureRules.reviveEvery * 2 + 0.5; t += 0.5) revived += field.step(0.5, inside, 2).filter((e) => e.type === 'revive').length;
    expect(revived).toBe(2);
  });

  it('el hospital vacío no devuelve a nadie', () => {
    const field = new CureField();
    field.add('hospital', { col: 5, row: 5 });
    const events = Array.from({ length: 60 }, () => field.step(0.5, [unit('a', 15, 15)], 3)).flat();
    expect(events.some((e) => e.type === 'revive')).toBe(false);
  });

  it('se va con su etiqueta', () => {
    const field = new CureField();
    field.add('kiosk', { col: 1, row: 1 }, 'esquina');
    expect(field.clear(['esquina'])).toHaveLength(1);
    expect(field.list()).toHaveLength(0);
  });
});
