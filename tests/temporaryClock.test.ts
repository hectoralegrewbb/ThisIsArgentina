import { describe, expect, it } from 'vitest';
import { dotLayout, dotsLeft, isLeavingSoon, leavingWarning, temporaryDots } from '../src/units/temporaryClock';

describe('reloj de los refuerzos', () => {
  it('los puntitos se apagan de a uno hasta irse', () => {
    expect(dotsLeft(20, 20)).toBe(temporaryDots);
    expect(dotsLeft(19.9, 20)).toBe(temporaryDots);
    expect(dotsLeft(10, 20)).toBe(temporaryDots / 2);
    expect(dotsLeft(0.1, 20)).toBe(1);
    expect(dotsLeft(0, 20)).toBe(0);
    // Nunca sube a medida que pasa el tiempo.
    let last = temporaryDots;
    for (let t = 25; t >= 0; t -= 0.25) {
      const now = dotsLeft(t, 25);
      expect(now).toBeLessThanOrEqual(last);
      last = now;
    }
  });

  it('titila solo en los últimos segundos', () => {
    expect(isLeavingSoon(leavingWarning + 0.1)).toBe(false);
    expect(isLeavingSoon(leavingWarning)).toBe(true);
    expect(isLeavingSoon(0)).toBe(false);
  });

  it('los puntitos caen en píxeles enteros, en elipse 2:1 y arrancan arriba', () => {
    const dots = dotLayout(10);
    expect(dots).toHaveLength(temporaryDots);
    dots.forEach((dot) => {
      expect(Number.isInteger(dot.x) && Number.isInteger(dot.y)).toBe(true);
      expect(Math.abs(dot.y)).toBeLessThanOrEqual(5);
    });
    expect(Math.abs(dots[0].x)).toBe(0);
    expect(dots[0].y).toBe(-5);
  });
});
