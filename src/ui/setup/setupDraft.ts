import type { MatchChoice } from '../../core/actions';
import type { LastSetup } from '../../core/preferences';
import { factions, getLeader, type FactionId } from '../../factions';
import { allMaps, getMap } from '../../maps';
import { difficulties, type Difficulty } from '../../match/rules';
import { getMode } from '../../core/teams';

/** Inicio por pasos: portada, después una decisión por pantalla; ajustes y acerca de cuelgan de la portada. */
export type SetupStep = 'home' | 'faction' | 'leader' | 'map' | 'settings' | 'about';
export const wizardSteps: SetupStep[] = ['faction', 'leader', 'map'];
export const factionOrder: FactionId[] = ['peronismo', 'zurdos', 'liberales', 'derecha', 'k'];

export type SetupDraft = MatchChoice & { leaderId: string };

const isFaction = (id: string | null | undefined): id is FactionId => !!id && id in factions;

/** Deja la elección consistente: rival distinto, líder de la facción y mapa abierto. */
export function normalizeDraft(draft: SetupDraft, bonusOpen: boolean): SetupDraft {
  const map = getMap(draft.mapId);
  return {
    factionId: draft.factionId,
    rival: draft.rival === draft.factionId ? null : draft.rival,
    difficulty: draft.difficulty,
    mapId: map.bonus && !bonusOpen ? allMaps[0].id : map.id,
    leaderId: getLeader(draft.factionId, draft.leaderId).id,
    mode: getMode(draft.mode).id,
  };
}

/** Lo elegido la última vez, o lo de siempre la primera vez. */
export function draftFrom(last: Partial<LastSetup>, bonusOpen: boolean): SetupDraft {
  const difficulty: Difficulty = last.difficulty && difficulties[last.difficulty] ? last.difficulty : 'normal';
  const factionId = isFaction(last.factionId) ? last.factionId : 'peronismo';
  return normalizeDraft(
    { factionId, rival: isFaction(last.enemyFactionId) ? last.enemyFactionId : null, difficulty, mapId: last.mapId ?? allMaps[0].id, leaderId: last.leaderId ?? '', mode: last.mode },
    bonusOpen,
  );
}

/** Hay partida anterior para repetir con un toque. */
export const hasLastSetup = (last: Partial<LastSetup>): boolean => isFaction(last.factionId) && !!last.mapId;

export function stepAfter(step: SetupStep): SetupStep | null {
  if (step === 'home') return wizardSteps[0];
  const index = wizardSteps.indexOf(step);
  return index < 0 ? null : (wizardSteps[index + 1] ?? null);
}

export function stepBefore(step: SetupStep): SetupStep {
  const index = wizardSteps.indexOf(step);
  return index > 0 ? wizardSteps[index - 1] : 'home';
}

/** "Zurdos con La Delegada · Córdoba Capital · Fácil", para el botón de repetir. */
export function draftSummary(draft: SetupDraft): string {
  const faction = factions[draft.factionId];
  const rival = draft.rival ? ` vs ${factions[draft.rival].name}` : '';
  const mode = getMode(draft.mode);
  const modeLabel = mode.id === 'duel' ? '' : `${mode.label} · `;
  return `${modeLabel}${faction.name}${rival} · ${getLeader(draft.factionId, draft.leaderId).name} · ${getMap(draft.mapId).name} · ${difficulties[draft.difficulty].label}`;
}
