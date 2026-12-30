import type { SideGoalSnapshot } from '../../story/sideGoals';
import { h, replayClass, setHidden } from '../dom';

const statusWords = { open: '', done: ', hecha', failed: ', perdida', hidden: '' } as const;

/**
 * Changas en el panel del objetivo: una línea corta por cada una, con su casilla. La escondida
 * dice que hay algo para encontrar sin contar qué.
 */
export function createSideGoalBoard(): { el: HTMLElement; render(goals: readonly SideGoalSnapshot[]): void } {
  const el = h('span', { class: 'goal__changas changas', hidden: true });
  let shown = '';

  const row = (goal: SideGoalSnapshot): HTMLElement => {
    const hidden = goal.status === 'hidden';
    const title = hidden ? 'Changa escondida' : goal.title;
    const hint = hidden || goal.status === 'open' ? goal.hint : goal.status === 'done' ? '¡Hecha!' : 'Se perdió';
    const item = h('span', { class: 'changas__row', 'data-status': goal.status, 'data-changa': goal.id, title: hint, 'aria-label': `Changa: ${title}. ${hint}${statusWords[goal.status]}` }, [
      h('span', { class: 'changas__box', 'aria-hidden': 'true' }),
      h('span', { class: 'changas__title', text: title }),
      h('span', { class: 'changas__hint', text: hint }),
    ]);
    return item;
  };

  const render = (goals: readonly SideGoalSnapshot[]): void => {
    setHidden(el, goals.length === 0);
    const key = goals.map((goal) => `${goal.id}:${goal.status}`).join('|');
    if (key === shown) return;
    const before = new Map(shown.split('|').map((part) => part.split(':') as [string, string]));
    shown = key;
    el.replaceChildren(
      ...goals.map((goal) => {
        const item = row(goal);
        if (goal.status === 'done' && before.has(goal.id) && before.get(goal.id) !== 'done') replayClass(item, 'is-paid');
        return item;
      }),
    );
  };
  return { el, render };
}
