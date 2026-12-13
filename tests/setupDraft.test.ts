import { describe, expect, it } from 'vitest';
import { factions } from '../src/factions';
import { allMaps } from '../src/maps';
import { draftFrom, draftSummary, hasLastSetup, normalizeDraft, stepAfter, stepBefore, wizardSteps } from '../src/ui/setup/setupDraft';

describe('setupDraft', () => {
  it('la primera vez arranca con lo de siempre', () => {
    const draft = draftFrom({}, false);
    expect(draft).toMatchObject({ factionId: 'peronismo', rival: null, difficulty: 'normal', mapId: allMaps[0].id });
    expect(draft.leaderId).toBe(factions.peronismo.leaders[0].id);
    expect(hasLastSetup({})).toBe(false);
  });

  it('recupera la última partida y la arregla si quedó rara', () => {
    const leader = factions.zurdos.leaders[1].id;
    const last = { factionId: 'zurdos' as const, enemyFactionId: 'zurdos' as const, difficulty: 'easy' as const, mapId: 'cordoba', leaderId: leader };
    expect(hasLastSetup(last)).toBe(true);
    expect(draftFrom(last, false)).toEqual({ factionId: 'zurdos', rival: null, difficulty: 'easy', mapId: 'cordoba', leaderId: leader, mode: 'duel' });
    expect(draftFrom({ ...last, mode: 'twoVsTwo' }, false).mode).toBe('twoVsTwo');
    expect(draftFrom({ ...last, mode: 'raro' as never }, false).mode).toBe('duel');
  });

  it('el mapa bonus cerrado vuelve al primero y el líder sigue a la facción', () => {
    const bonus = allMaps.find((map) => map.bonus)!;
    const draft = normalizeDraft({ factionId: 'k', rival: 'derecha', difficulty: 'hard', mapId: bonus.id, leaderId: factions.zurdos.leaders[0].id }, false);
    expect(draft.mapId).toBe(allMaps[0].id);
    expect(draft.leaderId).toBe(factions.k.leaders[0].id);
    expect(normalizeDraft({ ...draft, mapId: bonus.id }, true).mapId).toBe(bonus.id);
  });

  it('los pasos van de la portada a facción, líder y mapa, y vuelven', () => {
    expect(wizardSteps).toEqual(['faction', 'leader', 'map']);
    expect(stepAfter('home')).toBe('faction');
    expect(stepAfter('faction')).toBe('leader');
    expect(stepAfter('leader')).toBe('map');
    expect(stepAfter('map')).toBeNull();
    expect(stepBefore('map')).toBe('leader');
    expect(stepBefore('faction')).toBe('home');
    expect(stepAfter('settings')).toBeNull();
    expect(stepAfter('about')).toBeNull();
    expect(stepBefore('settings')).toBe('home');
  });

  it('el resumen nombra bando, rival, líder, mapa y dificultad', () => {
    const draft = draftFrom({ factionId: 'zurdos', enemyFactionId: 'k', difficulty: 'easy', mapId: 'cordoba' }, false);
    expect(draftSummary(draft)).toBe(`Zurdos vs ${factions.k.name} · ${factions.zurdos.leaders[0].name} · Córdoba Capital · Fácil`);
  });
});
