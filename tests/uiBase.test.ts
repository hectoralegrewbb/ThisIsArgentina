import { describe, expect, it } from 'vitest';
import { easedProgress } from '../src/ui/dom';
import { toastTop } from '../src/ui/hud/toastPlacement';

describe('cuenta animada', () => {
  it('no se pasa de largo si el cuadro viene antes del inicio o muy tarde', () => {
    expect(easedProgress(990, 1000, 450)).toBe(0);
    expect(easedProgress(-9000, 1000, 450)).toBe(0);
    expect(easedProgress(99999, 1000, 450)).toBe(1);
    const mid = easedProgress(1225, 1000, 450);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe('avisos debajo del HUD de arriba', () => {
  const column = { left: 510, right: 930 };

  it('bajan debajo de la barra de partida si cruza su columna', () => {
    const top = { left: 345, right: 1045, top: 14, bottom: 70 };
    const match = { left: 525, right: 800, top: 76, bottom: 146 };
    expect(toastTop([top, match], column, 12, 900)).toBe(154);
  });

  it('ignoran lo que no cruza la columna y lo que está en la mitad de abajo', () => {
    const side = { left: 1170, right: 1380, top: 80, bottom: 128 };
    const dock = { left: 0, right: 1440, top: 620, bottom: 900 };
    expect(toastTop([side, dock], column, 12, 900)).toBe(12);
  });
});
