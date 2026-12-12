import { describe, expect, it } from 'vitest';
import { assignGroup, boxSelection, clickSelection, pruneGroups, rectContains, rectFromPoints } from '../src/core/selection';
import { assignSlots, formationSlots } from '../src/units/formation';

describe('selección RTS', () => {
  it('clic reemplaza y shift-clic agrega o quita', () => {
    expect(clickSelection(['a', 'b'], 'c', false)).toEqual(['c']);
    expect(clickSelection(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(clickSelection(['a', 'b'], 'a', true)).toEqual(['b']);
  });

  it('el recuadro funciona arrastrado en cualquier dirección y suma con shift', () => {
    const rect = rectFromPoints(100, 80, 20, 10);
    expect(rect).toEqual({ x: 20, y: 10, width: 80, height: 70 });
    expect(rectContains(rect, 50, 50)).toBe(true);
    expect(rectContains(rect, 101, 50)).toBe(false);
    expect(boxSelection(['a'], ['a', 'b'], true)).toEqual(['a', 'b']);
    expect(boxSelection(['a'], ['b'], false)).toEqual(['b']);
  });

  it('grupos de control: asigna 1-9 y olvida a los caídos', () => {
    let groups = assignGroup({}, 1, ['a', 'b']);
    groups = assignGroup(groups, 10, ['z']);
    expect(groups).toEqual({ 1: ['a', 'b'] });
    expect(pruneGroups(groups, ['a'])).toEqual({ 1: ['b'] });
    expect(pruneGroups(groups, ['a', 'b'])).toEqual({});
  });

  it('la formación reparte casilleros distintos alrededor del destino', () => {
    const slots = formationSlots(5, { col: 10, row: 10 });
    expect(new Set(slots.map((s) => `${s.col},${s.row}`)).size).toBe(5);
    const centroid = slots.reduce((sum, s) => sum + s.col, 0) / slots.length;
    expect(centroid).toBeCloseTo(10, 0);
    const units = slots.map((_, i) => ({ id: String(i), pos: { col: i, row: 0 } }));
    const assigned = assignSlots(units, slots);
    expect(new Set(assigned.map((a) => a.slot)).size).toBe(5);
  });
});
