import { describe, expect, it } from 'vitest';
import { AttackWatch } from '../src/match/attackWatch';
import { IdleWatch, sameIds } from '../src/match/idleWatch';

describe('avisos de ataque', () => {
  it('agrupa los golpes de una misma pelea en un solo ping', () => {
    const watch = new AttackWatch();
    expect(watch.report(0.5, 0.5, 0, true).newPing).toBe(true);
    expect(watch.report(0.52, 0.5, 200, true).newPing).toBe(false);
    expect(watch.report(0.1, 0.9, 300, true).newPing).toBe(true);
    expect(watch.active(300)).toHaveLength(2);
  });

  it('el ping se apaga solo y se renueva mientras sigan pegando', () => {
    const watch = new AttackWatch({ pingMs: 1000 });
    watch.report(0.5, 0.5, 0, true);
    expect(watch.active(500)[0].life).toBeCloseTo(0.5);
    watch.report(0.5, 0.5, 900, true);
    expect(watch.active(1500)).toHaveLength(1);
    expect(watch.active(2000)).toHaveLength(0);
  });

  it('avisa solo fuera de cámara y con enfriamiento', () => {
    const watch = new AttackWatch({ alertGapMs: 10000 });
    expect(watch.report(0.5, 0.5, 0, true).alert).toBe(false);
    expect(watch.report(0.5, 0.5, 100, false).alert).toBe(true);
    expect(watch.report(0.2, 0.2, 5000, false).alert).toBe(false);
    expect(watch.report(0.2, 0.2, 10200, false).alert).toBe(true);
  });
});

describe('tropas quietas', () => {
  it('avisa solo las que pasaron el umbral y olvida a las que se movieron', () => {
    const watch = new IdleWatch(1000);
    expect(watch.update(['a', 'b'], 0)).toEqual([]);
    expect(watch.update(['a', 'b', 'c'], 600)).toEqual([]);
    expect(watch.update(['a', 'b', 'c'], 1000)).toEqual(['a', 'b']);
    expect(watch.update(['b', 'c'], 1700)).toEqual(['b', 'c']);
    // "a" se movió: si vuelve a quedarse quieta, la cuenta arranca de cero.
    expect(watch.update(['a', 'b', 'c'], 1800)).toEqual(['b', 'c']);
  });

  it('compara listas sin tocar el estado si no cambió', () => {
    expect(sameIds(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameIds(['a'], ['a', 'b'])).toBe(false);
    expect(sameIds(['b', 'a'], ['a', 'b'])).toBe(false);
  });
});
