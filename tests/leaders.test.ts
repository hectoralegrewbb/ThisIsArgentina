import { describe, expect, it } from 'vitest';
import { factions, getBuilding, getLeader } from '../src/factions';
import { buildingTotals, cooldownScale, minCooldownScale } from '../src/match/modifiers';

const all = Object.values(factions);
/** Sátira sin nombres propios: ningún texto de líder o edificio nombra a una persona real. */
const realNames = /per[oó]n|evita|eva duarte|milei|macri|kirchner|cristina|n[eé]stor|bullrich|kicillof|moyano|guevara|\bche\b|alberto|massa|larreta|villarruel/i;

describe('edificios y líderes', () => {
  it('cada facción tiene tres edificios y tres líderes con ids únicos', () => {
    const buildingIds = all.flatMap((faction) => faction.buildings.map((b) => b.id));
    const leaderIds = all.flatMap((faction) => faction.leaders.map((l) => `${faction.id}:${l.id}`));
    all.forEach((faction) => {
      expect(faction.buildings).toHaveLength(3);
      expect(faction.leaders).toHaveLength(3);
      expect(faction.units.structure).toBe(faction.buildings[0]);
    });
    expect(new Set(buildingIds).size).toBe(15);
    expect(new Set(leaderIds).size).toBe(15);
  });

  it('cada edificio aporta algo: torreta, Influencia, cura, producción o recarga', () => {
    all.flatMap((faction) => faction.buildings).forEach((building) => {
      const { income, heal, production, cooldown } = building.effect;
      expect(building.dmg > 0 || !!income || !!heal || !!production || !!cooldown, building.name).toBe(true);
    });
  });

  it('líderes y edificios usan nombres paródicos, sin nombres reales', () => {
    all.forEach((faction) => {
      faction.leaders.forEach((leader) => expect(`${leader.name} ${leader.perk} ${leader.quote}`).not.toMatch(realNames));
      faction.buildings.forEach((building) => expect(`${building.name} ${building.passive}`).not.toMatch(realNames));
    });
  });

  it('getLeader y getBuilding vuelven al primero si el id no es de la facción', () => {
    expect(getLeader('k', 'elGeneral').id).toBe('laPresidenta');
    expect(getLeader('k', 'elPinguino').id).toBe('elPinguino');
    expect(getBuilding('zurdos', 'bunker').id).toBe('centroSocial');
  });

  it('suma los efectos de los edificios y limita la recarga a la mitad', () => {
    const [centro, antena] = factions.k.buildings;
    expect(buildingTotals([centro, antena])).toEqual({ income: 2, production: 0, cooldown: 0.35 });
    expect(cooldownScale(factions.k.leaders[0], 0.35)).toBe(minCooldownScale);
    expect(cooldownScale(factions.peronismo.leaders[0], 0)).toBe(1);
  });
});
