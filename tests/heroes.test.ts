import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { campaignMissions } from '../src/story/campaign';
import { drawHeroStrip, heroPalette } from '../src/world/pixel/heroArt';
import { heroIds, heroLooks } from '../src/world/pixel/heroLooks';
import { drawPersonStrip } from '../src/world/pixel/personArt';

const pixels = (strip: { data: ArrayLike<number> }): string => Array.from(strip.data).join(',');

describe('héroes del modo historia', () => {
  it('cada héroe pertenece a una facción del juego', () => {
    heroIds.forEach((id) => expect(Object.keys(factions)).toContain(heroLooks[id].faction));
  });

  it('el dibujo de cada héroe es único y distinto de las tropas del modo libre', () => {
    const seen = new Set<string>();
    heroIds.forEach((id) => {
      const hero = pixels(drawHeroStrip(id));
      expect(seen.has(hero)).toBe(false);
      seen.add(hero);
      const faction = heroLooks[id].faction;
      (['melee', 'ranged'] as const).forEach((role) => {
        expect(pixels(drawPersonStrip(faction, role, heroPalette(id)))).not.toBe(hero);
      });
    });
  });

  it('los protagonistas de la campaña usan su diseño de héroe', () => {
    const used = JSON.stringify(campaignMissions());
    (['rulo', 'ruloCanas', 'rulito', 'tiaPocha', 'donaChela', 'comisario', 'patrona', 'remarcador', 'ministro', 'vendedora', 'dormilon', 'enfermera', 'ministroAmigable', 'padrino', 'ajustador', 'contadora', 'nieta'] as const)
      .forEach((id) => expect(used).toContain(`"hero":"${id}"`));
    const referenced = [...used.matchAll(/"hero":"(\w+)"/g)].map((m) => m[1]);
    referenced.forEach((id) => expect(heroIds).toContain(id));
  });
});
