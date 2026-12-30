import type { GameActions } from '../../core/actions';
import type { GameState } from '../../core/gameState';
import { loadLastSetup, loadProgress, safeStorage, type LastSetup } from '../../core/preferences';
import type { Store } from '../../core/store';
import { modes } from '../../core/teams';
import { factions, getLeader } from '../../factions';
import { getMap } from '../../maps';
import { attachRipple, h, replayClass } from '../dom';
import { createFactionStep } from './factionStep';
import { createHomeStep } from './homeStep';
import { createLeaderStep } from './leaderStep';
import { createAboutStep } from './aboutStep';
import { createMapStep } from './mapStep';
import { createQuickStart } from './quickStart';
import { createSettingsStep } from './settingsStep';
import type { PickerStep, StepContext } from './pickerKit';
import { draftFrom, normalizeDraft, stepAfter, stepBefore, wizardSteps, type SetupDraft, type SetupStep } from './setupDraft';

export interface FactionPicker {
  el: HTMLElement;
  destroy(): void;
}

type WizardStep = 'faction' | 'leader' | 'map';
type PanelStep = Exclude<SetupStep, 'home'>;
const stepNames: Record<WizardStep, string> = { faction: 'Bando', leader: 'Líder', map: 'Mapa' };
const isWizard = (step: SetupStep): step is WizardStep => step in stepNames;

/**
 * Inicio por pasos: portada con un botón grande, y después una decisión por pantalla
 * (bando, líder, mapa y rival) con volver atrás y la elección anterior ya marcada.
 * Flechas cambian la opción del paso, Enter avanza y Escape vuelve.
 */
export function createFactionPicker(store: Store<GameState>, actions: GameActions, last: Partial<LastSetup>): FactionPicker {
  // El mapa bonus se abre con la primera victoria.
  const bonusOpen = (): boolean => loadProgress(safeStorage()).wins >= 1;
  let draft: SetupDraft = draftFrom(last, bonusOpen());
  let step: SetupStep = 'home';

  const ctx: StepContext = {
    actions,
    draft: () => draft,
    update: (patch) => {
      draft = normalizeDraft({ ...draft, ...patch }, bonusOpen());
      actions.tapFeedback();
      render();
    },
    bonusOpen,
  };

  const home = createHomeStep(actions, {
    story: () => actions.openStory(),
    free: () => go('faction', 1),
    settings: () => go('settings', 1),
    about: () => go('about', 1),
  });
  const steps: Record<PanelStep, PickerStep> = {
    faction: createFactionStep(ctx),
    leader: createLeaderStep(ctx),
    map: createMapStep(ctx),
    settings: createSettingsStep(store, actions),
    about: createAboutStep(actions),
  };
  const quick = createQuickStart(actions, bonusOpen);
  steps.faction.el.append(quick.el);

  const back = h('button', { class: 'picker__back plate', type: 'button', 'aria-label': 'Volver' }, [h('span', { 'aria-hidden': 'true', text: '‹' })]);
  attachRipple(back);
  back.addEventListener('click', () => go(stepBefore(step), -1));
  const dots = wizardSteps.map((id) => h('li', { class: 'picker__dot', 'data-step': id }, [h('span', { class: 'picker__dotMark', 'aria-hidden': 'true' }), h('span', { class: 'picker__dotName', text: stepNames[id as WizardStep] })]));
  const progress = h('ol', { class: 'picker__progress', 'aria-label': 'Pasos' }, dots);
  const eyebrow = h('p', { class: 'picker__eyebrow' });
  const title = h('h2', { class: 'picker__title', id: 'pickerTitle' });

  const summary = h('p', { class: 'picker__summary' });
  const next = h('button', { class: 'picker__next plate', type: 'button' }, [h('span', { class: 'picker__nextText' })]);
  attachRipple(next);
  next.addEventListener('click', () => {
    replayClass(next, 'is-pressed');
    const to = stepAfter(step);
    if (to) go(to, 1);
  });
  const play = h('button', { class: 'picker__play plate', type: 'button', 'data-key': 'Enter' }, [h('span', { text: 'Comenzar' })]);
  attachRipple(play);
  play.addEventListener('click', () => {
    replayClass(play, 'is-pressed');
    actions.startMatch(draft);
  });
  const foot = h('div', { class: 'picker__foot' }, [summary, next, play]);

  const body = h('div', { class: 'picker__body' }, [home.el, ...Object.values(steps).map((s) => s.el)]);
  const card = h('div', { class: 'picker__card' }, [h('header', { class: 'picker__head' }, [back, progress]), eyebrow, title, body, foot]);
  const el = h('div', { class: 'picker', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pickerTitle', hidden: true }, [card]);

  const eyebrowFor = (): string => {
    if (step === 'settings' || step === 'about') return 'This Is Argentina';
    if (step === 'map') return `${getMap(draft.mapId).name} · ${draft.mode && draft.mode !== 'duel' ? modes[draft.mode].label : '1 contra 1'}`;
    if (step === 'leader') return factions[draft.factionId].name;
    return '1 contra 1';
  };

  function render(): void {
    const faction = factions[draft.factionId];
    el.style.setProperty('--pickColor', faction.palette.primary);
    el.style.setProperty('--pickAccent', faction.palette.accent);
    el.dataset.step = step;
    // La portada va sobre la plaza; los demás pasos, sobre una pared que la tapa.
    actions.setCurtain(step !== 'home');
    const index = wizardSteps.indexOf(step);
    back.hidden = step === 'home';
    progress.hidden = !isWizard(step);
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-done', i < index);
      dot.classList.toggle('is-current', i === index);
    });
    if (step === 'home') eyebrow.replaceChildren('This Is ', h('span', { class: 'is-celeste', text: 'Argentina' }));
    else eyebrow.textContent = eyebrowFor();
    title.textContent = step === 'home' ? 'Tomá la Rosada' : steps[step].title;
    home.el.hidden = step !== 'home';
    Object.entries(steps).forEach(([id, view]) => (view.el.hidden = id !== step));
    if (step === 'home') home.render();
    else steps[step].render();
    if (step === 'faction') quick.refresh();

    const to = stepAfter(step);
    foot.hidden = !isWizard(step);
    next.hidden = !to || !isWizard(step);
    play.hidden = step !== 'map';
    if (to && isWizard(to)) next.querySelector('.picker__nextText')!.textContent = `Siguiente: ${stepNames[to]}`;
    // El bando ya está arriba en el paso del líder; el resumen acompaña al Jugar.
    summary.hidden = step !== 'map';
    summary.textContent = `${faction.name} · ${getLeader(draft.factionId, draft.leaderId).name}`;
  }

  /** Cambia de pantalla con un deslizamiento hacia adelante o hacia atrás. */
  function go(to: SetupStep, direction: 1 | -1): void {
    if (to === step) return;
    step = to;
    actions.tapFeedback();
    render();
    const shown = to === 'home' ? home.el : steps[to].el;
    shown.dataset.dir = direction > 0 ? 'forward' : 'back';
    replayClass(shown, 'is-entering');
    el.scrollTo({ top: 0 });
    focusPrimary();
  }

  const focusPrimary = (): void => {
    const target = step === 'home' ? home.primary : step === 'map' ? play : isWizard(step) ? next : back;
    requestAnimationFrame(() => target.focus({ preventScroll: true }));
  };

  const sync = (phase: GameState['match']['phase']): void => {
    const open = phase === 'setup';
    if (open === !el.hidden) return;
    el.hidden = !open;
    el.classList.toggle('is-open', false);
    if (!open) return;
    draft = draftFrom(loadLastSetup(safeStorage()), bonusOpen());
    step = 'home';
    render();
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      focusPrimary();
    });
  };

  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden) return;
    if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && step !== 'home') {
      steps[step].cycle?.(event.key === 'ArrowRight' ? 1 : -1);
      event.preventDefault();
    } else if (event.key === 'Escape' && step !== 'home') {
      event.preventDefault();
      go(stepBefore(step), -1);
    } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement) && (step === 'home' || isWizard(step))) {
      event.preventDefault();
      (step === 'home' ? home.primary : step === 'map' ? play : next).click();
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
