import { describe, expect, it } from 'vitest';
import { computeLevel, levelProgress, levelThresholds } from '../src/core/progression';

describe('progresión de facción', () => {
  it('pide una bandera para el Nivel 1 y dos para los siguientes', () => {
    expect(computeLevel(5000, 0)).toBe(0);
    expect(computeLevel(804, 1)).toBe(1);
    expect(computeLevel(5000, 1)).toBe(1);
    expect(computeLevel(1200, 2)).toBe(2);
  });

  it('sube en 500 / 1200 / 2500 de influencia acumulada', () => {
    expect(computeLevel(499, 2)).toBe(0);
    expect(computeLevel(500, 2)).toBe(1);
    expect(computeLevel(1200, 3)).toBe(2);
    expect(computeLevel(2500, 2)).toBe(3);
    expect(computeLevel(99999, 2)).toBe(3);
  });

  it('calcula el avance dentro del tramo actual', () => {
    expect(levelProgress(250, 0)).toEqual({ level: 0, ratio: 0.5, nextThreshold: 500 });
    expect(levelProgress(850, 1).ratio).toBeCloseTo(0.5);
    expect(levelProgress(levelThresholds[2], 3)).toEqual({ level: 3, ratio: 1, nextThreshold: null });
    // Juntó de sobra pero le faltan puntos: la barra queda llena esperando.
    expect(levelProgress(900, 0).ratio).toBe(1);
  });
});
