import { describe, expect, it } from 'vitest';
import { RubbleField, rubbleRules } from '../src/story/rubbleField';

describe('escombros (capítulo 4)', () => {
  it('un montón quieto cubre de entrada a los que están adentro', () => {
    const field = new RubbleField();
    field.add({ col: 10, row: 10 }, 2);
    expect(field.covers({ col: 11, row: 10.5 })).toBe(true);
    expect(field.covers({ col: 13, row: 10 })).toBe(false);
  });

  it('una pedrada no hace nada hasta que las piedras se asientan', () => {
    const field = new RubbleField();
    field.add({ col: 5, row: 5 }, 1.5, 'escombro', true);
    expect(field.covers({ col: 5, row: 5 })).toBe(false);
    expect(field.step(rubbleRules.fallSeconds / 2)).toEqual([]);
    const events = field.step(rubbleRules.fallSeconds);
    expect(events.map((event) => event.type)).toEqual(['landed']);
    expect(field.covers({ col: 5, row: 5 })).toBe(true);
    expect(field.step(1)).toEqual([]);
  });

  it('clear saca solo los montones con esa etiqueta', () => {
    const field = new RubbleField();
    field.add({ col: 1, row: 1 }, 1, 'a');
    field.add({ col: 8, row: 8 }, 1, 'b');
    expect(field.clear(['a'])).toHaveLength(1);
    expect(field.list()).toHaveLength(1);
    expect(field.covers({ col: 1, row: 1 })).toBe(false);
  });

  it('frena y cubre, pero no tanto como para trabar una misión', () => {
    expect(rubbleRules.slow).toBeGreaterThanOrEqual(0.6);
    expect(rubbleRules.taken).toBeLessThan(1);
  });
});
