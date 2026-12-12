import type { GameActions } from '../../core/actions';
import type { GameState } from '../../core/gameState';
import { loadProgress, safeStorage, type LastSetup } from '../../core/preferences';
import type { Store } from '../../core/store';
import { factions, getLeader, type FactionDef, type FactionId } from '../../factions';
import { allMaps, getMap } from '../../maps';
import { difficulties, difficultyOrder, type Difficulty } from '../../match/rules';
import { attachRipple, h, replayClass } from '../dom';
import { unitPortrait } from '../portraits';
import { createDailyCard } from './dailyCard';
import { mapPreview } from './mapPreview';

const order: FactionId[] = ['peronismo', 'zurdos', 'liberales', 'derecha', 'k'];
const roles = ['melee', 'ranged', 'tank', 'structure'] as const;

export interface FactionPicker {
  el: HTMLElement;
  destroy(): void;
}

/**
 * Pantalla de elección: tu facción (con sus tropas, edificio y habilidades), el rival
 * (al azar o elegido) y la dificultad. Flechas cambian de facción y Enter arranca.
 */
export function createFactionPicker(store: Store<GameState>, actions: GameActions, last: Partial<LastSetup>): FactionPicker {
  let mine: FactionId = last.factionId && factions[last.factionId] ? last.factionId : 'peronismo';
  let rival: FactionId | null = last.enemyFactionId && factions[last.enemyFactionId] ? last.enemyFactionId : null;
  let difficulty: Difficulty = last.difficulty && difficulties[last.difficulty] ? last.difficulty : 'normal';
  // El mapa bonus se abre con la primera victoria.
  const bonusOpen = (): boolean => loadProgress(safeStorage()).wins >= 1;
  const playable = (id: string | undefined): string => {
    const map = getMap(id);
    return map.bonus && !bonusOpen() ? allMaps[0].id : map.id;
  };
  let mapId = playable(last.mapId);
  let leaderId = getLeader(mine, last.leaderId).id;

  const radio = (className: string, label: string, onPick: () => void, extra: Record<string, string> = {}): HTMLButtonElement => {
    const button = h('button', { class: className, type: 'button', role: 'radio', ...extra }, [label]);
    attachRipple(button);
    button.addEventListener('click', () => {
      onPick();
      actions.tapFeedback();
      render();
    });
    return button;
  };

  const tabs = order.map((id) => {
    const faction = factions[id];
    const tab = radio('picker__tab', '', () => (mine = id), { 'data-faction': id, 'aria-label': faction.name });
    tab.style.setProperty('--tabColor', faction.palette.primary);
    tab.style.setProperty('--tabAccent', faction.palette.accent);
    tab.replaceChildren(h('span', { class: 'picker__tabArt', 'aria-hidden': 'true' }, [unitPortrait(id, 'melee')]), h('span', { class: 'picker__tabName', text: faction.name }));
    return tab;
  });

  const name = h('h3', { class: 'picker__name' });
  const motto = h('p', { class: 'picker__motto' });
  const units = h('ul', { class: 'picker__units' });
  const abilities = h('ol', { class: 'picker__abilities' });
  const buildings = h('ul', { class: 'picker__buildings', 'aria-label': 'Edificios' });
  const detail = h('article', { class: 'picker__detail', 'aria-live': 'polite' }, [name, motto, units, abilities, buildings]);
  const leaders = h('div', { class: 'picker__leaders', role: 'radiogroup', 'aria-labelledby': 'leaderLabel' });

  const randomChip = radio('picker__chip', 'Al azar', () => (rival = null), { 'data-rival': 'random' });
  const rivalChips = order.map((id) => {
    const chip = radio('picker__chip picker__chip--faction', factions[id].name, () => (rival = id), { 'data-rival': id });
    chip.style.setProperty('--tabColor', factions[id].palette.primary);
    return chip;
  });
  const mapChips = allMaps.map((map) => {
    const chip = radio('picker__chip', map.bonus ? `★ ${map.name}` : map.name, () => {
      if (map.bonus && !bonusOpen()) actions.notify(`Ganá una partida para abrir ${map.name}`);
      else mapId = map.id;
    }, { 'data-map': map.id });
    return chip;
  });
  const eyebrow = h('p', { class: 'picker__eyebrow' });
  const mapArt = h('span', { class: 'picker__mapArt', 'aria-hidden': 'true' });
  const mapBlurb = h('p', { class: 'picker__mapBlurb', 'aria-live': 'polite' });
  const difficultyChips = difficultyOrder.map((option) => radio('picker__chip', difficulties[option].label, () => (difficulty = option), { 'data-difficulty': option }));

  const play = h('button', { class: 'picker__play', type: 'button', 'data-key': 'Enter' }, [h('span', { text: 'Jugar' })]);
  attachRipple(play);
  play.addEventListener('click', () => {
    replayClass(play, 'is-pressed');
    actions.startMatch({ factionId: mine, rival, difficulty, mapId, leaderId });
  });

  const story = h('button', { class: 'picker__story', type: 'button' }, [
    h('span', { class: 'picker__storyIcon', 'aria-hidden': 'true', text: '📖' }),
    h('span', { class: 'picker__storyText' }, [h('strong', { text: 'Modo historia' }), h('span', { text: 'Camino a la Rosada' })]),
  ]);
  attachRipple(story);
  story.addEventListener('click', () => actions.openStory());
  const daily = createDailyCard(actions);
  const help = h('button', { class: 'picker__help', type: 'button' }, [h('span', { class: 'picker__helpMark', 'aria-hidden': 'true', text: '?' }), h('span', { text: 'Cómo jugar' })]);
  attachRipple(help);
  help.addEventListener('click', () => actions.openHelp());

  const card = h('div', { class: 'picker__card' }, [
    eyebrow,
    h('h2', { class: 'picker__title', id: 'pickerTitle', text: 'Elegí tu bando' }),
    h('div', { class: 'picker__shortcuts' }, [story, help]),
    daily.el,
    h('div', { class: 'picker__tabs', role: 'radiogroup', 'aria-label': 'Tu facción' }, tabs),
    detail,
    h('div', { class: 'picker__row' }, [h('span', { class: 'picker__label', id: 'leaderLabel', text: 'Líder' }), leaders]),
    h('div', { class: 'picker__row' }, [
      h('span', { class: 'picker__label', id: 'rivalLabel', text: 'Rival' }),
      h('div', { class: 'picker__chips', role: 'radiogroup', 'aria-labelledby': 'rivalLabel' }, [randomChip, ...rivalChips]),
    ]),
    h('div', { class: 'picker__row' }, [
      h('span', { class: 'picker__label', id: 'mapLabel', text: 'Mapa' }),
      h('div', { class: 'picker__chips', role: 'radiogroup', 'aria-labelledby': 'mapLabel' }, mapChips),
      h('div', { class: 'picker__map' }, [mapArt, mapBlurb]),
    ]),
    h('div', { class: 'picker__row' }, [
      h('span', { class: 'picker__label', id: 'difficultyLabel', text: 'Dificultad' }),
      h('div', { class: 'picker__chips', role: 'radiogroup', 'aria-labelledby': 'difficultyLabel' }, difficultyChips),
    ]),
    play,
  ]);
  const el = h('div', { class: 'picker', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pickerTitle', hidden: true }, [card]);

  const renderDetail = (faction: FactionDef): void => {
    name.textContent = faction.name;
    motto.textContent = faction.motto;
    units.replaceChildren(
      ...roles.map((role) => {
        const unit = faction.units[role];
        return h('li', { class: 'picker__unit' }, [
          h('span', { class: 'picker__unitArt', 'aria-hidden': 'true' }, [unitPortrait(faction.id, role)]),
          h('span', { class: 'picker__unitName', text: unit.name }),
          h('span', { class: 'picker__unitPassive', text: unit.passive }),
        ]);
      }),
    );
    abilities.replaceChildren(
      ...faction.abilities.map((ability) =>
        h('li', { class: 'picker__ability' }, [
          h('span', { class: 'picker__abilityIcon', 'aria-hidden': 'true', text: ability.icon }),
          h('span', { class: 'picker__abilityName', text: `N${ability.level} · ${ability.name}` }),
          h('span', { class: 'picker__abilityText', text: ability.description }),
        ]),
      ),
    );
    buildings.replaceChildren(
      ...faction.buildings.map((building) =>
        h('li', { class: 'picker__building' }, [h('span', { class: 'picker__abilityName', text: building.name }), h('span', { class: 'picker__abilityText', text: building.passive })]),
      ),
    );
    leaders.replaceChildren(
      ...faction.leaders.map((leader) => {
        const card = radio('picker__leader', '', () => (leaderId = leader.id), { 'data-leader': leader.id, 'aria-label': `${leader.name}: ${leader.perk}` });
        card.replaceChildren(
          h('span', { class: 'picker__leaderIcon', 'aria-hidden': 'true', text: leader.icon }),
          h('span', { class: 'picker__leaderName', text: leader.name }),
          h('span', { class: 'picker__leaderPerk', text: leader.perk }),
        );
        return card;
      }),
    );
  };

  let shownMap = '';
  const renderMap = (): void => {
    const open = bonusOpen();
    mapChips.forEach((chip) => {
      const locked = getMap(chip.dataset.map).bonus === true && !open;
      chip.setAttribute('aria-checked', String(chip.dataset.map === mapId));
      chip.classList.toggle('is-locked', locked);
      chip.setAttribute('aria-disabled', String(locked));
    });
    if (shownMap === mapId) return;
    const map = getMap(mapId);
    eyebrow.textContent = `${map.name} · 1 contra 1`;
    mapBlurb.textContent = map.blurb;
    mapArt.replaceChildren(mapPreview(map));
    if (shownMap) replayClass(mapArt, 'is-swapped');
    shownMap = mapId;
  };

  let shown: FactionId | null = null;
  const render = (): void => {
    if (rival === mine) rival = null;
    const faction = factions[mine];
    leaderId = getLeader(mine, leaderId).id;
    el.style.setProperty('--pickColor', faction.palette.primary);
    el.style.setProperty('--pickAccent', faction.palette.accent);
    tabs.forEach((tab) => tab.setAttribute('aria-checked', String(tab.dataset.faction === mine)));
    randomChip.setAttribute('aria-checked', String(rival === null));
    rivalChips.forEach((chip) => {
      chip.setAttribute('aria-checked', String(chip.dataset.rival === rival));
      chip.hidden = chip.dataset.rival === mine;
    });
    difficultyChips.forEach((chip) => chip.setAttribute('aria-checked', String(chip.dataset.difficulty === difficulty)));
    renderMap();
    if (shown !== mine) {
      renderDetail(faction);
      if (shown) replayClass(detail, 'is-swapped');
      shown = mine;
    }
    leaders.querySelectorAll<HTMLElement>('[data-leader]').forEach((card) => card.setAttribute('aria-checked', String(card.dataset.leader === leaderId)));
  };

  const sync = (phase: GameState['match']['phase']): void => {
    const open = phase === 'setup';
    if (open === !el.hidden) return;
    el.hidden = !open;
    el.classList.toggle('is-open', false);
    if (!open) return;
    daily.refresh();
    render();
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      play.focus({ preventScroll: true });
    });
  };

  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const step = event.key === 'ArrowRight' ? 1 : order.length - 1;
      mine = order[(order.indexOf(mine) + step) % order.length];
      actions.tapFeedback();
      render();
      event.preventDefault();
    } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      play.click();
    }
  };
  window.addEventListener('keydown', onKey);
  const unsub = store.select((state) => state.match.phase, sync);
  sync(store.getState().match.phase);
  return {
    el,
    destroy: () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    },
  };
}
