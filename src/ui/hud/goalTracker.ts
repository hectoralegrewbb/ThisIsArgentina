import type { GameState } from '../../core/gameState';
import { goalChain, nextGoal } from '../../core/goals';
import { h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { createAlarmBoard } from './alarmBoard';
import { createCutBoard } from './cutBoard';
import { createPriceBoard } from './priceBoard';
import { createSideGoalBoard } from './sideGoalBoard';
import type { HudComponent, HudContext } from './context';

/**
 * Objetivo actual: una línea clara de qué hacer ahora, con su barra de avance.
 * Al cumplirlo festeja (tilde, brillo y vibración) y pasa al siguiente.
 */
export function createGoalTracker(ctx: HudContext): HudComponent {
  const step = h('span', { class: 'goal__step', text: '1' });
  const title = h('span', { class: 'goal__title', text: '' });
  const hint = h('span', { class: 'goal__hint', text: '' });
  const bar = h('span', { class: 'goal__bar', 'aria-hidden': 'true' });
  const check = h('span', { class: 'goal__check', 'aria-hidden': 'true' }, [pixelIcon('check')]);
  const price = createPriceBoard();
  const alarm = createAlarmBoard();
  const cuts = createCutBoard();
  const changas = createSideGoalBoard();
  const el = h('section', { class: 'hud__goal goal', role: 'status', 'aria-live': 'polite', 'aria-label': 'Objetivo' }, [
    h('span', { class: 'goal__badge', 'aria-hidden': 'true' }, [step, check]),
    h('span', { class: 'goal__text' }, [title, hint]),
    price.el,
    alarm.el,
    cuts.el,
    changas.el,
    bar,
  ]);

  let reached = 0;
  let shownId = '';
  /** Misión del modo historia: el objetivo es el paso del guion, no la guía de escaramuza. */
  const renderMission = (mission: NonNullable<GameState['mission']>, sideGoals: GameState['sideGoals']): void => {
    const id = `mission-${mission.index}`;
    if (id !== shownId) {
      if (shownId.startsWith('mission-')) {
        replayClass(el, 'is-done');
        ctx.actions.tapFeedback();
      }
      shownId = id;
      step.textContent = String(mission.index + 1);
      title.textContent = mission.title;
      el.dataset.goal = id;
      el.setAttribute('aria-label', `Objetivo ${mission.index + 1} de ${mission.total}: ${mission.title}`);
    }
    hint.textContent = mission.hint;
    bar.style.setProperty('--progress', mission.progress.toFixed(3));
    price.render(mission.price);
    alarm.render(mission.alarm);
    cuts.render(mission.cuts);
    changas.render(sideGoals);
  };
  const render = (): void => {
    const state = ctx.store.getState();
    if (state.match.phase !== 'playing') return;
    if (state.mission) return renderMission(state.mission, state.sideGoals);
    price.render(null);
    alarm.render(null);
    cuts.render(null);
    changas.render([]);
    const goal = nextGoal(state, reached);
    if (goal.index > reached) {
      reached = goal.index;
      replayClass(el, 'is-done');
      ctx.actions.tapFeedback();
    }
    if (goal.id !== shownId) {
      shownId = goal.id;
      step.textContent = String(goal.index + 1);
      title.textContent = goal.title;
      el.dataset.goal = goal.id;
      el.setAttribute('aria-label', `Objetivo ${goal.index + 1} de ${goalChain.length}: ${goal.title}`);
    }
    hint.textContent = goal.hint;
    bar.style.setProperty('--progress', goal.progress.toFixed(3));
  };

  const unsubs = [
    ctx.store.subscribe(render),
    ctx.events.on('rematch', () => {
      reached = 0;
      shownId = '';
    }),
  ];
  render();
  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}
