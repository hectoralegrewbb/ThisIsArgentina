import { getMap, objectiveTitle } from '../../maps';
import type { GameState, Team } from '../../core/gameState';
import { matchRules } from '../../match/rules';
import { h, replayClass } from '../dom';
import type { HudComponent, HudContext } from './context';

export const formatClock = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Estado de la partida de un vistazo: vida de las dos bases y el objetivo del mapa
 * (quién la tiene y cuánto le falta). Late cuando algo se pone en riesgo.
 */
export function createMatchBar(ctx: HudContext): HudComponent {
  const baseBar = (team: Team, label: string) => {
    const fill = h('span', { class: 'matchBar__fill' });
    const el = h('div', { class: `matchBar__base matchBar__base--${team}`, role: 'meter', 'aria-label': `${label}: Centro de Mando`, 'aria-valuemin': 0, 'aria-valuemax': 100 }, [
      h('span', { class: 'matchBar__label', text: label }),
      h('span', { class: 'matchBar__track' }, [fill]),
    ]);
    return { el, fill };
  };
  const player = baseBar('player', 'Vos');
  const enemy = baseBar('enemy', 'Rival');
  const playerLabel = player.el.querySelector('.matchBar__label')!;
  const enemyLabel = enemy.el.querySelector('.matchBar__label')!;
  const clock = h('span', { class: 'matchBar__clock', text: '00:00' });
  const objective = h('div', { class: 'matchBar__objective', role: 'img', 'aria-label': 'Objetivo libre' }, [h('span', { class: 'matchBar__casa', 'aria-hidden': 'true' }), clock]);
  const el = h('section', { class: 'hud__match matchBar', 'aria-label': 'Partida' }, [player.el, objective, enemy.el]);

  let lastHolder: Team | null = null;
  /** En misión las barras son la columna propia y la policía que queda; el centro, lo que falta. */
  const renderMission = (state: GameState, mission: NonNullable<GameState['mission']>): void => {
    playerLabel.textContent = 'Columna';
    enemyLabel.textContent = 'Policía';
    player.el.setAttribute('aria-label', 'Tu columna');
    enemy.el.setAttribute('aria-label', 'Policía en pie');
    clock.textContent = mission.timeLeft !== null ? formatClock(mission.timeLeft) : mission.counter ?? formatClock(state.match.elapsed);
    objective.dataset.holder = state.match.objective.holder ?? 'none';
    objective.style.setProperty('--hold', state.match.objective.ratio.toFixed(3));
    objective.setAttribute('aria-label', `${mission.title}: ${mission.hint}`);
  };
  const render = (state: GameState): void => {
    const { bases, objective: hold, elapsed } = state.match;
    if (state.mission) {
      ([['player', player], ['enemy', enemy]] as const).forEach(([team, bar]) => {
        const ratio = Math.max(0, Math.min(1, bases[team]));
        bar.fill.style.transform = `scaleX(${ratio})`;
        bar.el.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        bar.el.classList.toggle('is-danger', team === 'player' && ratio < 0.35);
      });
      return renderMission(state, state.mission);
    }
    playerLabel.textContent = 'Vos';
    enemyLabel.textContent = 'Rival';
    ([['player', player], ['enemy', enemy]] as const).forEach(([team, bar]) => {
      const ratio = Math.max(0, Math.min(1, bases[team]));
      bar.fill.style.transform = `scaleX(${ratio})`;
      bar.el.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      bar.el.classList.toggle('is-danger', ratio < 0.35);
    });
    objective.dataset.holder = hold.holder ?? 'none';
    objective.style.setProperty('--hold', hold.ratio.toFixed(3));
    const left = Math.ceil(matchRules.objectiveSeconds * (1 - hold.ratio));
    clock.textContent = hold.holder ? `${left} s` : formatClock(elapsed);
    const name = objectiveTitle(getMap(state.mapId));
    objective.setAttribute('aria-label', hold.holder ? `${name}: ${hold.holder === 'player' ? 'tuyo' : 'del rival'}, faltan ${left} segundos` : `${name}: libre`);
    if (hold.holder !== lastHolder) {
      lastHolder = hold.holder;
      if (hold.holder) replayClass(objective, 'is-taken');
    }
  };
  const unsubs = [
    ctx.store.subscribe(render),
    ctx.store.select(
      (s) => s.match.bases.player,
      (value, prev) => value < prev && replayClass(player.el, 'is-hit'),
    ),
    ctx.store.select(
      (s) => s.match.bases.enemy,
      (value, prev) => value < prev && replayClass(enemy.el, 'is-hit'),
    ),
  ];
  render(ctx.store.getState());
  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}
