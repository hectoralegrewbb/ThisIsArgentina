import type { GameActions } from '../../core/actions';
import { loadLastSetup, safeStorage } from '../../core/preferences';
import { factions } from '../../factions';
import { attachRipple, h, replayClass } from '../dom';
import { unitPortrait } from '../portraits';
import { createDailyCard } from './dailyCard';
import { draftFrom, draftSummary, hasLastSetup } from './setupDraft';

export interface HomeStep {
  el: HTMLElement;
  /** El botón grande, para darle foco. */
  primary: HTMLButtonElement;
  render(): void;
}

/**
 * Portada: un solo botón grande para empezar (como los juegos de celular que funcionan),
 * repetir la última partida con un toque, y a mano la historia, el desafío y la guía.
 */
export function createHomeStep(actions: GameActions, bonusOpen: () => boolean, onStart: () => void): HomeStep {
  const start = h('button', { class: 'picker__start', type: 'button' }, [
    h('span', { class: 'picker__startText', text: 'Jugar' }),
    h('span', { class: 'picker__startHint', text: 'Bando, líder y mapa en 3 pasos' }),
  ]);
  attachRipple(start);
  start.addEventListener('click', () => {
    replayClass(start, 'is-pressed');
    onStart();
  });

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

  const story = h('button', { class: 'picker__story', type: 'button' }, [
    h('span', { class: 'picker__storyIcon', 'aria-hidden': 'true', text: '📖' }),
    h('span', { class: 'picker__storyText' }, [h('strong', { text: 'Modo historia' }), h('span', { text: 'Camino a la Rosada' })]),
  ]);
  attachRipple(story);
  story.addEventListener('click', () => actions.openStory());
  const help = h('button', { class: 'picker__help', type: 'button' }, [h('span', { class: 'picker__helpMark', 'aria-hidden': 'true', text: '?' }), h('span', { text: 'Cómo jugar' })]);
  attachRipple(help);
  help.addEventListener('click', () => actions.openHelp());
  const daily = createDailyCard(actions);

  const el = h('section', { class: 'picker__step picker__step--home', 'data-step': 'home' }, [
    h('p', { class: 'picker__tagline', text: 'Cinco bandos, una plaza. Tomá la Casa Rosada.' }),
    start,
    again,
    h('div', { class: 'picker__shortcuts' }, [story, help]),
    daily.el,
  ]);

  return {
    el,
    primary: start,
    render: () => {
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
