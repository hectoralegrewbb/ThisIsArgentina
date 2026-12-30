import { getMap, objectiveTitle } from '../../maps';
import type { GameState, Team } from '../../core/gameState';
import { matchRules } from '../../match/rules';
import { Alliances, getMode } from '../../core/teams';
import { isFoeOfPlayer } from '../../world/teamTint';
import { h, replayClass } from '../dom';
import { objectiveIcon } from '../pixel/objectiveIcons';
import type { HudComponent, HudContext } from './context';

export const formatClock = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * La partida de un vistazo: una cinchada entre las dos bases con lo que se pelea en el medio
 * (el dibujo del objetivo del mapa, quién lo tiene y cuánto falta). Late cuando algo peligra.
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
  const icon = h('span', { class: 'matchBar__icon', 'aria-hidden': 'true' });
  const objective = h('div', { class: 'matchBar__objective', role: 'img', 'aria-label': 'Objetivo libre' }, [icon, clock]);
  const el = h('section', { class: 'hud__match matchBar', 'aria-label': 'Partida' }, [player.el, objective, enemy.el]);

  let lastHolder: Team | null = null;
  let shownArt = '';
  const renderIcon = (state: GameState): void => {
    const { art } = getMap(state.mapId).objective;
    if (art === shownArt) return;
    shownArt = art;
    icon.replaceChildren(objectiveIcon(art));
  };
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
    renderIcon(state);
    if (state.mission) {
      ([['player', player], ['enemy', enemy]] as const).forEach(([team, bar]) => {
        const ratio = Math.max(0, Math.min(1, bases[team] ?? 0));
        bar.fill.style.transform = `scaleX(${ratio})`;
        bar.el.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        bar.el.classList.toggle('is-danger', team === 'player' && ratio < 0.35);
      });
      return renderMission(state, state.mission);
    }
    const foes = new Alliances(getMode(state.mode)).foesOf('player');
    playerLabel.textContent = 'Vos';
    enemyLabel.textContent = foes.length > 1 ? 'Rivales' : 'Rival';
    ([['player', player], ['enemy', enemy]] as const).forEach(([team, bar]) => {
      const ratio = team === 'player' ? clamp01(bases.player ?? 0) : foesStanding(bases, foes);
      bar.fill.style.transform = `scaleX(${ratio})`;
      bar.el.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      bar.el.classList.toggle('is-danger', ratio < 0.35);
    });
    // La barra del objetivo solo distingue tu lado (vos o tu aliado) del de enfrente.
    objective.dataset.holder = hold.holder ? (isFoeOfPlayer(hold.holder) ? 'enemy' : 'player') : 'none';
    objective.style.setProperty('--hold', hold.ratio.toFixed(3));
    const left = Math.ceil(matchRules.objectiveSeconds * (1 - hold.ratio));
    clock.textContent = hold.holder ? `${left} s` : formatClock(elapsed);
    const name = objectiveTitle(getMap(state.mapId));
    objective.setAttribute('aria-label', hold.holder ? `${name}: ${isFoeOfPlayer(hold.holder) ? 'del rival' : hold.holder === 'player' ? 'tuyo' : 'de tu aliado'}, faltan ${left} segundos` : `${name}: libre`);
    if (hold.holder !== lastHolder) {
      lastHolder = hold.holder;
      if (hold.holder) replayClass(objective, 'is-taken');
    }
  };
  const unsubs = [
    ctx.store.subscribe(render),
    ctx.store.select(
      (s) => s.match.bases.player ?? 0,
      (value, prev) => value < prev && replayClass(player.el, 'is-hit'),
    ),
    ctx.store.select(
      (s) => foesStanding(s.match.bases, new Alliances(getMode(s.mode)).foesOf('player')),
      (value, prev) => value < prev && replayClass(enemy.el, 'is-hit'),
    ),
  ];
  render(ctx.store.getState());
  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** Lo que queda en pie de los rivales: promedio de sus Centros de Mando (uno solo en el 1 contra 1). */
function foesStanding(bases: Partial<Record<Team, number>>, foes: Team[]): number {
  if (!foes.length) return 0;
  return clamp01(foes.reduce((sum, team) => sum + (bases[team] ?? 0), 0) / foes.length);
}
