import type { GameState } from '../../core/gameState';
import { goalChain, nextGoal } from '../../core/goals';
import { h, replayClass, setText } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { createAlarmBoard } from './alarmBoard';
import { createCutBoard } from './cutBoard';
import { createPriceBoard } from './priceBoard';
import { createSideGoalBoard } from './sideGoalBoard';
import type { HudComponent, HudContext } from './context';

/** Cuánto queda desplegada sola cuando cambia el objetivo (después se dobla y deja ver el mapa). */
const unrollMs = 7000;

/** Doblada: el título. Con la explicación: sale sola al cambiar. Entera, con las changas: al tocarla. */
type Unrolled = 'title' | 'hint' | 'all';

interface GoalView {
  id: string;
  number: number;
  total: number;
  title: string;
  hint: string;
  progress: number;
}

/**
 * La consigna, en una pancarta entre dos palos: qué hacer ahora y cuánto falta. Al cambiar se
 * despliega con la explicación y después se dobla sola; tocarla la abre entera o la cierra. Al
 * cumplirla festeja (tilde, saltito y vibración) y pasa a la siguiente.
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
  const toggle = h('button', { class: 'goal__toggle', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Ver la consigna completa' });
  const el = h('section', { class: 'hud__goal goal', role: 'status', 'aria-live': 'polite', 'aria-label': 'Objetivo' }, [
    h('span', { class: 'goal__cloth' }, [
      h('span', { class: 'goal__badge', 'aria-hidden': 'true' }, [step, check]),
      h('span', { class: 'goal__text' }, [title, hint]),
      price.el,
      alarm.el,
      cuts.el,
      changas.el,
      bar,
    ]),
    toggle,
  ]);

  let rollTimer = 0;
  const unroll = (shows: Unrolled): void => {
    window.clearTimeout(rollTimer);
    el.dataset.open = shows;
    toggle.setAttribute('aria-expanded', String(shows === 'all'));
  };
  const unrollForAWhile = (shows: Unrolled): void => {
    unroll(shows);
    rollTimer = window.setTimeout(() => unroll('title'), unrollMs);
  };
  toggle.addEventListener('click', () => {
    unroll(el.dataset.open === 'all' ? 'title' : 'all');
    ctx.actions.tapFeedback();
  });

  let reached = 0;
  let shownId = '';
  let changasDone = 0;
  const show = (goal: GoalView, celebrates: boolean): void => {
    if (goal.id !== shownId) {
      if (celebrates) {
        replayClass(el, 'is-done');
        ctx.actions.feel('confirm');
      }
      shownId = goal.id;
      step.textContent = String(goal.number);
      title.textContent = goal.title;
      el.dataset.goal = goal.id;
      el.setAttribute('aria-label', `Objetivo ${goal.number} de ${goal.total}: ${goal.title}`);
      unrollForAWhile('hint');
    }
    setText(hint, goal.hint);
    bar.style.setProperty('--progress', goal.progress.toFixed(3));
  };

  /** Misión del modo historia: la consigna es el paso del guion, con sus tableros en vivo. */
  const renderMission = (mission: NonNullable<GameState['mission']>, sideGoals: GameState['sideGoals']): void => {
    show({ id: `mission-${mission.index}`, number: mission.index + 1, total: mission.total, title: mission.title, hint: mission.hint, progress: mission.progress }, shownId.startsWith('mission-'));
    price.render(mission.price);
    alarm.render(mission.alarm);
    cuts.render(mission.cuts);
    changas.render(sideGoals);
    // Una changa recién hecha se muestra aunque la pancarta estuviera doblada.
    const done = sideGoals.filter((goal) => goal.status === 'done').length;
    if (done > changasDone) unrollForAWhile('all');
    changasDone = done;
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
    const advanced = goal.index > reached;
    reached = Math.max(reached, goal.index);
    show({ ...goal, number: goal.index + 1, total: goalChain.length }, advanced);
  };

  const unsubs = [
    ctx.store.subscribe(render),
    ctx.events.on('rematch', () => {
      reached = 0;
      shownId = '';
      changasDone = 0;
    }),
  ];
  unroll('hint');
  render();
  return {
    el,
    destroy: () => {
      window.clearTimeout(rollTimer);
      unsubs.forEach((unsub) => unsub());
    },
  };
}
