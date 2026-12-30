import { describe, expect, it } from 'vitest';
import { easedProgress } from '../src/ui/dom';
import { dodgePapers, dodgeScreens, toastTop } from '../src/ui/hud/toastPlacement';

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

  it('con una ficha abierta en el medio, la tira va al borde de arriba', () => {
    const paper = { left: 122, right: 478, top: 8, bottom: 214 };
    expect(dodgePapers(118, 44, [paper])).toBe(0);
    expect(dodgePapers(118, 44, [{ ...paper, top: 230, bottom: 436 }])).toBe(118);
    expect(dodgePapers(118, 44, [])).toBe(118);
  });

  it('la tele que sigue a la tropa le saca lugar de la derecha solo si están en el mismo renglón', () => {
    const tv = { left: 665, right: 802, top: 116, bottom: 220 };
    expect(dodgeScreens(118, 40, [tv], 844)).toBe(187);
    expect(dodgeScreens(60, 40, [tv], 844)).toBe(0);
  });
});
