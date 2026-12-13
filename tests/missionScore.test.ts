import { describe, expect, it } from 'vitest';
import { emptyStats } from '../src/core/gameState';
import { missionPar, missionResult } from '../src/story/missionScore';

describe('puntaje de misión', () => {
  it('tres estrellas: gana rápido y cuida a la columna', () => {
    const stats = { ...emptyStats(), kills: 20, produced: 6, losses: 4, specials: 2 };
    const result = missionResult(stats, 300, missionPar({ timeLimit: 720 }), true);
    expect(result).toMatchObject({ stars: 3, fast: true, careful: true, par: 432 });
    expect(result.score).toBe(1970);
  });

  it('una estrella si tarda y pierde más de los que se suman; nada si pierde', () => {
    const stats = { ...emptyStats(), losses: 9, produced: 2 };
    expect(missionResult(stats, 900, 480, true)).toMatchObject({ stars: 1, fast: false, careful: false });
    expect(missionResult(stats, 100, 480, false)).toMatchObject({ stars: 0, score: 0 });
    expect(missionPar({})).toBe(480);
  });
});
