import type { GameActions } from '../../core/actions';
import { loadLastSetup, safeStorage } from '../../core/preferences';
import { factions } from '../../factions';
import { attachRipple, h, replayClass } from '../dom';
import { unitPortrait } from '../portraits';
import { createDailyCard } from './dailyCard';
import { draftFrom, draftSummary, hasLastSetup } from './setupDraft';

export interface QuickStart {
  el: HTMLElement;
  refresh(): void;
}

/** Atajos del modo libre, al pie del paso del bando: repetir la última partida y el desafío del día. */
export function createQuickStart(actions: GameActions, bonusOpen: () => boolean): QuickStart {
  const againArt = h('span', { class: 'picker__againArt', 'aria-hidden': 'true' });
  const againSummary = h('span', { class: 'picker__againSummary' });
  const again = h('button', { class: 'picker__again', type: 'button' }, [
    againArt,
    h('span', { class: 'picker__againText' }, [h('strong', { text: 'Repetir la última' }), againSummary]),
  ]);
  attachRipple(again);
  again.addEventListener('click', () => {
    replayClass(again, 'is-pressed');
    actions.startMatch(draftFrom(loadLastSetup(safeStorage()), bonusOpen()));
  });
  const daily = createDailyCard(actions);
  const el = h('div', { class: 'picker__quick', 'aria-label': 'Atajos' }, [h('span', { class: 'picker__label', text: 'Atajos' }), again, daily.el]);

  return {
    el,
    refresh: () => {
      daily.refresh();
      const last = loadLastSetup(safeStorage());
      again.hidden = !hasLastSetup(last);
      if (again.hidden) return;
      const draft = draftFrom(last, bonusOpen());
      againSummary.textContent = draftSummary(draft);
      again.style.setProperty('--tabColor', factions[draft.factionId].palette.primary);
      againArt.replaceChildren(unitPortrait(draft.factionId, 'melee'));
    },
  };
}
