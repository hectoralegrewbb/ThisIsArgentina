import { describe, expect, it } from 'vitest';
import { allMaps } from '../src/maps';
import { roundRobin } from './balance/roundRobin';

/**
 * Balance con todo el juego encendido (GDD §6.12): las dos IA usan habilidades N1–N3,
 * líderes, tienda y obras. Todas contra todas, en los dos lados, en los seis mapas.
 * BALANCE_SEEDS=0,1,2,3,4,5 BALANCE_REPORT=1 da una medición más fina con detalle.
 */
const seeds = (process.env.BALANCE_SEEDS ?? '0,1').split(',').map(Number);
const report = Boolean(process.env.BALANCE_REPORT);

describe('balance con habilidades, líderes y tienda', () => {
  it('ninguna facción gana menos del 35% ni más del 65%', () => {
    const result = roundRobin(allMaps.map((map) => map.id), seeds);
    if (report) {
      const lines = [
        ...result.factions.map((f) => `${f.id.padEnd(10)} ${(f.rate * 100).toFixed(1)}% (${f.games})`),
        ...result.leaders.map((l) => `  ${l.faction}:${l.leader} ${(l.rate * 100).toFixed(0)}%`),
        `por objetivo ${result.byObjective}, duración media ${result.avgDuration.toFixed(0)} s`,
      ];
      process.stderr.write(`${lines.join('\n')}\n`);
    }
    for (const faction of result.factions) {
      expect(faction.rate, faction.id).toBeGreaterThanOrEqual(0.35);
      expect(faction.rate, faction.id).toBeLessThanOrEqual(0.65);
    }
    expect(result.timeouts).toBeLessThan(result.factions.length * 2);
  }, 120_000);
});
