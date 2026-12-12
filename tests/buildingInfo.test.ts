import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { buildingInfo, buildingPerks, commandCenterDef, effectOf, isCommandCenter } from '../src/units/buildingInfo';
import { findUnitDef } from '../src/ui/hud/context';

describe('ficha de edificio', () => {
  it('cada edificio de cada facción dice para qué sirve y aporta algo', () => {
    Object.values(factions).forEach((faction) => {
      faction.buildings.forEach((building) => {
        const info = buildingInfo(building, effectOf(faction, building.id), { team: 'player', built: true, hpRatio: 1 });
        expect(info.purpose.length, building.id).toBeGreaterThan(8);
        expect(info.perks.length, building.id).toBeGreaterThan(0);
      });
    });
  });

  it('las ventajas salen de su efecto y su torreta', () => {
    const peronismo = factions.peronismo;
    const unidadBasica = peronismo.buildings[0];
    expect(buildingPerks(unidadBasica, effectOf(peronismo, unidadBasica.id))).toEqual([
      '+2 de Influencia por segundo',
      'Cura 4 de vida por segundo a tu tropa a 3 casillas',
    ]);
    const bunker = factions.derecha.buildings[0];
    expect(buildingPerks(bunker, {})).toEqual([`Torreta: ${bunker.dmg} de daño a ${bunker.range} casillas`]);
  });

  it('la base propia ofrece producir y mejoras; la rival, atacarla', () => {
    const base = commandCenterDef(factions.k);
    expect(isCommandCenter(base.id)).toBe(true);
    expect(buildingInfo(base, {}, { team: 'player', built: true, hpRatio: 1 }).actions).toEqual(['produce', 'shop']);
    const rival = buildingInfo(base, {}, { team: 'enemy', built: true, hpRatio: 1 });
    expect(rival.actions).toEqual([]);
    expect(rival.tip).toContain('atacarlo');
  });

  it('en obra o golpeado, el consejo cambia', () => {
    const office = factions.liberales.buildings[2];
    expect(buildingInfo(office, {}, { team: 'player', built: false, hpRatio: 0.2 }).tip).toContain('En obra');
    expect(buildingInfo(office, {}, { team: 'player', built: true, hpRatio: 0.5 }).tip).toContain('repararlo');
    expect(buildingInfo(office, {}, { team: 'player', built: true, hpRatio: 1 }).tip).toBeNull();
  });

  it('el HUD encuentra los tres edificios y la base de cada facción', () => {
    Object.values(factions).forEach((faction) => {
      [...faction.buildings, commandCenterDef(faction)].forEach((def) => {
        expect(findUnitDef(def.id)).toMatchObject({ faction: { id: faction.id }, unit: { id: def.id } });
      });
    });
  });
});
