import type { GameActions } from '../../core/actions';
import { loadProgress, safeStorage } from '../../core/preferences';
import { difficulties, difficultyOrder, type Difficulty } from '../../match/rules';
import { sideGoalsOf } from '../../story/campaign/changas';
import { routesOf } from '../../story/campaign/routes';
import { favorsFor, missionLevels } from '../../story/missionSetup';
import { attachRipple, h } from '../dom';

export interface MissionChoice {
  level: Difficulty;
  routeId: string | null;
}

/** Botones de elegir uno; `onPick` recibe el id. */
function radioRow<T extends string>(label: string, className: string, options: Array<{ id: T; content: Node[] }>, current: T, actions: GameActions, onPick: (id: T) => void): HTMLElement {
  const buttons = options.map(({ id, content }) => {
    const button = h('button', { class: `${className}Option plate`, type: 'button', role: 'radio', 'data-option': id, 'aria-checked': String(id === current) }, content);
    attachRipple(button);
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-checked', String(other === button)));
      actions.tapFeedback();
      onPick(id);
    });
    return button;
  });
  return h('div', { class: className, role: 'radiogroup', 'aria-label': label }, buttons);
}

const heading = (text: string): HTMLElement => h('strong', { class: 'missionOptions__heading', text });

/**
 * Lo que se decide antes de una misión: dificultad, por dónde entrar (si hay más de una entrada),
 * los favores que llegan de la anterior y las changas que se pueden hacer.
 */
export function createMissionOptions(missionId: string, actions: GameActions): { el: HTMLElement; choice: MissionChoice } {
  const progress = loadProgress(safeStorage());
  const routes = routesOf(missionId);
  const favors = favorsFor(missionId, progress.changas);
  const goals = sideGoalsOf(missionId);
  const done = progress.changas[missionId] ?? [];
  const choice: MissionChoice = { level: 'normal', routeId: routes[0]?.id ?? null };

  const levelText = h('span', { class: 'missionOptions__note', text: missionLevels.normal.text });
  const levels = radioRow('Dificultad', 'missionLevels', difficultyOrder.map((id) => ({ id, content: [h('span', { text: difficulties[id].label })] })), choice.level, actions, (id) => {
    choice.level = id;
    levelText.textContent = missionLevels[id].text;
  });

  const parts: Node[] = [heading('Dificultad'), levels, levelText];
  if (routes.length > 1) {
    parts.push(
      heading('Por dónde entrás'),
      radioRow('Por dónde entrás', 'missionRoutes', routes.map((route) => ({ id: route.id, content: [h('strong', { text: route.title }), h('span', { text: route.text })] })), routes[0].id, actions, (id) => {
        choice.routeId = id;
      }),
    );
  }
  if (favors.length) parts.push(heading('Viene con vos'), h('ul', { class: 'missionOptions__list missionOptions__list--favors' }, favors.map((favor) => h('li', { text: favor.text }))));
  if (goals.length) {
    parts.push(
      heading('Changas (opcionales)'),
      h('ul', { class: 'missionOptions__list' }, goals.map((goal) => {
        const made = done.includes(goal.id);
        const secret = Boolean(goal.hidden) && !made;
        return h('li', { 'data-done': String(made) }, [h('strong', { text: secret ? 'Changa escondida' : goal.title }), h('span', { text: secret ? goal.hint : `${goal.hint} Premio: ${goal.rewardText.charAt(0).toLowerCase()}${goal.rewardText.slice(1)}.` })]);
      })),
    );
  }
  return { el: h('section', { class: 'missionOptions' }, parts), choice };
}
