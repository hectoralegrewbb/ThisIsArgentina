import { factions } from '../../factions';
import { allMaps, getMap } from '../../maps';
import { difficulties, difficultyOrder } from '../../match/rules';
import { getMode, isCrowded, matchModes, modes } from '../../core/teams';
import { h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { choice, cycleIn, type PickerStep, type StepContext } from './pickerKit';
import { factionOrder } from './setupDraft';
import { mapPreview } from './mapPreview';

/** Paso 3: dónde se juega, contra quién y qué tan difícil. */
export function createMapStep(ctx: StepContext): PickerStep {
  const mapCards = allMaps.map((map) => {
    const card = choice('picker__mapCard', '', () => {
      if (map.bonus && !ctx.bonusOpen()) ctx.actions.notify(`Ganá una partida para abrir ${map.name}`);
      else ctx.update({ mapId: map.id });
    }, { 'data-map': map.id, 'aria-label': map.name });
    card.replaceChildren(
      h('span', { class: 'picker__mapThumb', 'aria-hidden': 'true' }, [mapPreview(map)]),
      h('span', { class: 'picker__mapName' }, [...(map.bonus ? [pixelIcon('star')] : []), map.name]),
      h('span', { class: 'picker__mapLock', 'aria-hidden': 'true' }, [pixelIcon('lock')]),
    );
    return card;
  });
  const blurb = h('p', { class: 'picker__mapBlurb', 'aria-live': 'polite' });

  const randomChip = choice('picker__chip plate', 'Al azar', () => ctx.update({ rival: null }), { 'data-rival': 'random' });
  const rivalChips = factionOrder.map((id) => {
    const chip = choice('picker__chip picker__chip--faction plate', factions[id].name, () => ctx.update({ rival: id }), { 'data-rival': id });
    chip.style.setProperty('--tabColor', factions[id].palette.primary);
    return chip;
  });
  const modeChips = matchModes.map((id) => choice('picker__chip picker__chip--mode plate', modes[id].label, () => ctx.update({ mode: id }), { 'data-mode': id }));
  const modeHint = h('p', { class: 'picker__modeHint', 'aria-live': 'polite' });
  const difficultyChips = difficultyOrder.map((option) => choice('picker__chip plate', difficulties[option].label, () => ctx.update({ difficulty: option }), { 'data-difficulty': option }));

  const row = (id: string, label: string, chips: HTMLElement[]): HTMLElement =>
    h('div', { class: 'picker__row' }, [h('span', { class: 'picker__label', id, text: label }), h('div', { class: 'picker__chips', role: 'radiogroup', 'aria-labelledby': id }, chips)]);

  const el = h('section', { class: 'picker__step picker__step--map', 'data-step': 'map' }, [
    h('div', { class: 'picker__maps', role: 'radiogroup', 'aria-label': 'Mapa' }, mapCards),
    blurb,
    row('modeLabel', 'Modo', modeChips),
    modeHint,
    row('rivalLabel', 'Rival', [randomChip, ...rivalChips]),
    row('difficultyLabel', 'Dificultad', difficultyChips),
  ]);

  let shownMap = '';
  let shownMode = '';
  return {
    el,
    title: 'Mapa, modo y rival',
    render: () => {
      const draft = ctx.draft();
      const open = ctx.bonusOpen();
      mapCards.forEach((card) => {
        const locked = getMap(card.dataset.map).bonus === true && !open;
        card.setAttribute('aria-checked', String(card.dataset.map === draft.mapId));
        card.classList.toggle('is-locked', locked);
        card.setAttribute('aria-disabled', String(locked));
      });
      randomChip.setAttribute('aria-checked', String(draft.rival === null));
      rivalChips.forEach((chip) => {
        chip.setAttribute('aria-checked', String(chip.dataset.rival === draft.rival));
        chip.hidden = chip.dataset.rival === draft.factionId;
      });
      difficultyChips.forEach((chip) => chip.setAttribute('aria-checked', String(chip.dataset.difficulty === draft.difficulty)));
      const mode = getMode(draft.mode);
      modeChips.forEach((chip) => chip.setAttribute('aria-checked', String(chip.dataset.mode === mode.id)));
      const rivalLabel = el.querySelector<HTMLElement>('#rivalLabel');
      if (rivalLabel) rivalLabel.textContent = mode.id === 'duel' ? 'Rival' : 'Un rival';
      if (shownMode !== mode.id) {
        modeHint.textContent = isCrowded(mode.id) ? `${mode.hint}. Mapa más grande y más banderas.` : mode.hint;
        if (shownMode) replayClass(modeHint, 'is-swapped');
        shownMode = mode.id;
      }
      if (shownMap === draft.mapId) return;
      blurb.textContent = getMap(draft.mapId).blurb;
      if (shownMap) replayClass(blurb, 'is-swapped');
      shownMap = draft.mapId;
    },
    cycle: (step) => {
      const open = allMaps.filter((map) => !map.bonus || ctx.bonusOpen()).map((map) => map.id);
      ctx.update({ mapId: cycleIn(open, ctx.draft().mapId, step) });
    },
  };
}
