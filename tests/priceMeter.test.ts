import { describe, expect, it } from 'vitest';
import { PriceMeter } from '../src/story/priceMeter';
import { priceRatio } from '../src/ui/hud/priceBoard';

const rules = { item: 'Kilo de pan', start: 1000, rise: 2, every: 10, limit: 8000, freezeOnCollect: 5 };

describe('PriceMeter', () => {
  it('remarca cada `every` segundos y se pasa al llegar al límite', () => {
    const meter = new PriceMeter(rules);
    expect(meter.step(9)).toEqual([]);
    expect(meter.step(1)).toEqual([{ type: 'priceUp', level: 1, value: 2000 }]);
    meter.step(10);
    expect(meter.step(10)).toEqual([{ type: 'priceUp', level: 3, value: 8000 }, { type: 'priceOver' }]);
    expect(meter.step(100)).toEqual([]);
  });

  it('congelado no corre, y parado no vuelve a correr', () => {
    const meter = new PriceMeter(rules);
    meter.freeze(meter.collectFreeze);
    meter.step(4);
    expect(meter.snapshot().frozen).toBe(1);
    expect(meter.step(1)).toEqual([]);
    expect(meter.snapshot()).toMatchObject({ frozen: 0, next: 0 });
    meter.freeze(Infinity);
    expect(meter.step(50)).toEqual([]);
    expect(meter.snapshot().stopped).toBe(true);
  });

  it('el ritmo frena la suba', () => {
    const meter = new PriceMeter(rules);
    expect(meter.step(10, 0.5)).toEqual([]);
    expect(meter.snapshot()).toMatchObject({ next: 0.5, pace: 0.5 });
    expect(meter.step(10, 0)).toEqual([]);
  });

  it('la barra del cartel avanza por subas, no por pesos', () => {
    expect(priceRatio({ start: 1000, value: 1000, limit: 8000 })).toBe(0);
    expect(priceRatio({ start: 1000, value: 2000, limit: 8000 })).toBeCloseTo(1 / 3);
    expect(priceRatio({ start: 1000, value: 9000, limit: 8000 })).toBe(1);
  });
});
