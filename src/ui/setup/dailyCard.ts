import type { GameActions } from '../../core/actions';
import { loadProgress, safeStorage } from '../../core/preferences';
import { factions } from '../../factions';
import { getMap } from '../../maps';
import { dailyChallenge, dayKey, liveStreak } from '../../match/dailyChallenge';
import { difficulties } from '../../match/rules';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { troopSprite } from '../sprites';

export interface DailyCard {
  el: HTMLElement;
  /** Relee la fecha y la racha (al volver al menú puede ser otro día). */
  refresh(): void;
}

/** Tarjeta del desafío del día en la elección de facción: qué toca hoy, la racha y el botón para jugarlo. */
export function createDailyCard(actions: GameActions, now: () => Date = () => new Date()): DailyCard {
  const art = h('span', { class: 'daily__art', 'aria-hidden': 'true' });
  const streak = h('span', { class: 'daily__streak' });
  const matchup = h('span', { class: 'daily__matchup' });
  const goal = h('strong', { class: 'daily__goal' });
  const play = h('button', { class: 'daily__play plate', type: 'button' }, [h('span', { text: 'Jugar desafío' })]);
  attachRipple(play);
  play.addEventListener('click', () => {
    replayClass(play, 'is-pressed');
    actions.startDaily(now());
  });
  const el = h('section', { class: 'daily', 'aria-label': 'Desafío del día' }, [
    art,
    h('div', { class: 'daily__info' }, [h('span', { class: 'daily__head' }, [h('span', { class: 'daily__eyebrow', text: 'Desafío del día' }), streak]), goal, matchup]),
    play,
  ]);

  const refresh = (): void => {
    const today = dayKey(now());
    const challenge = dailyChallenge(today);
    const record = loadProgress(safeStorage()).daily;
    const done = record.last === today;
    const days = liveStreak(record, today);
    const mine = factions[challenge.factionId];
    el.style.setProperty('--dailyColor', mine.palette.primary);
    el.classList.toggle('is-done', done);
    art.replaceChildren(troopSprite(challenge.factionId, 'melee'));
    goal.textContent = challenge.goal.text;
    matchup.textContent = `${mine.name} vs ${factions[challenge.enemyFactionId].name} · ${getMap(challenge.mapId).name} · ${difficulties[challenge.difficulty].label}`;
    streak.hidden = days === 0;
    streak.replaceChildren(pixelIcon('fire'), `${days} ${days === 1 ? 'día' : 'días'}`);
    play.firstElementChild!.replaceChildren(...(done ? [pixelIcon('check'), 'Hecho · otra vez'] : ['Jugar desafío']));
  };
  refresh();
  return { el, refresh };
}
