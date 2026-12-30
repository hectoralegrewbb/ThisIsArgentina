import type { EndPhase, GameState, MatchReason } from '../../core/gameState';
import { loadProgress, safeStorage } from '../../core/preferences';
import { getMap } from '../../maps';
import { dailyChallenge, dailyMet, recordDaily } from '../../match/dailyChallenge';
import { difficulties, difficultyOrder, type Difficulty } from '../../match/rules';
import { getChapter, nextChapter, type StoryLine } from '../../story/chapters';
import { clippingFor } from '../../story/clippings';
import { missionPar, missionResult } from '../../story/missionScore';
import { sideGoalsOf } from '../../story/campaign/changas';
import { attachRipple, h, replayClass } from '../dom';
import type { HudComponent, HudContext } from './context';
import { formatClock } from './matchBar';
import { showClipping } from './clippingView';
import { speakerPortrait } from '../speakerPortrait';
import { playSummary, type SummaryRow } from './missionSummary';

const headlines: Record<EndPhase, Record<MatchReason, (objective: string) => string>> = {
  won: { base: () => 'Derribaste el Centro de Mando rival', objective: (name) => `Sostuviste ${name} 30 segundos` },
  lost: { base: () => 'Cayó tu Centro de Mando', objective: (name) => `El rival se quedó con ${name}` },
};

const tipsFor = ({ units, abilities }: HudContext['faction'], objective: string): string[] => [
  'Cada punto estratégico suma +2 de Influencia por segundo.',
  `${units.structure.name}: ${units.structure.passive.toLowerCase()}.`,
  `Mezclá tropas: ${units.ranged.name} pega desde atrás de ${units.melee.name}.`,
  `Si el rival se planta en ${objective}, meté una tropa al lado: con los dos se frena la cuenta.`,
  `Con una bandera y 500 de Influencia desbloqueás ${abilities[0].name}.`,
  'Cada facción juega distinto: probá otra desde el menú.',
];

const pickTip = (tips: string[], elapsed: number): string => tips[Math.floor(elapsed) % tips.length];

/** Favores que ganó esta partida para la misión siguiente. */
const favorTexts = (missionId: string, made: string[]): string[] => sideGoalsOf(missionId).flatMap((goal) => (goal.favor && made.includes(goal.id) ? [goal.favor.text] : []));

/** 1 estrella por ganar, +1 por ganar rápido, +1 por cuidar a la tropa. */
export function starsFor(state: GameState): number {
  if (state.match.phase !== 'won') return 0;
  const { elapsed, stats } = state.match;
  return 1 + (elapsed <= 600 ? 1 : 0) + (stats.losses <= Math.max(2, stats.kills / 2) ? 1 : 0);
}

/** Resultado del desafío del día, si esta partida lo era. */
function dailyLine(state: GameState): { text: string; met: boolean } | null {
  if (!state.dailyKey) return null;
  const challenge = dailyChallenge(state.dailyKey);
  if (dailyMet(challenge, state)) {
    // La racha se calcula igual que al guardar: anotar el mismo día dos veces no suma.
    const { streak } = recordDaily(loadProgress(safeStorage()).daily, state.dailyKey);
    return { text: `¡Desafío cumplido! Racha de ${streak} ${streak === 1 ? 'día' : 'días'}. Mañana hay otro.`, met: true };
  }
  const goal = challenge.goal.text.toLowerCase();
  return { text: state.match.phase === 'won' ? `Ganaste, pero el desafío pedía: ${goal}. ¡Otra!` : `El desafío sigue en pie: ${goal}.`, met: false };
}

/**
 * Pantalla final: la tapa del diario de mañana. Festeja o consuela, muestra lo que hiciste y deja
 * la revancha a un toque, con la dificultad a mano para subir o bajar un cambio.
 */
export function createEndScreen(ctx: HudContext): HudComponent {
  let difficulty: Difficulty = ctx.store.getState().match.difficulty;
  const eyebrow = h('p', { class: 'endScreen__eyebrow' });
  const title = h('h2', { class: 'endScreen__title', id: 'endTitle' });
  const subtitle = h('p', { class: 'endScreen__subtitle' });
  const stars = h('div', { class: 'endScreen__stars', role: 'img' }, [0, 1, 2].map(() => h('span', { class: 'endScreen__star', 'aria-hidden': 'true' })));
  const stats = h('dl', { class: 'endScreen__stats' });
  const tip = h('p', { class: 'endScreen__tip' });
  const outro = h('div', { class: 'endScreen__story', hidden: true });
  const rematch = h('button', { class: 'endScreen__rematch plate', type: 'button', 'data-key': 'Enter' }, [h('span', { text: 'Revancha' })]);
  attachRipple(rematch);
  const change = h('button', { class: 'endScreen__change plate', type: 'button', text: 'Menú principal' });
  attachRipple(change);
  change.addEventListener('click', () => ctx.actions.openSetup());
  const chips = difficultyOrder.map((option) => {
    const chip = h('button', { class: 'endScreen__chip plate', type: 'button', role: 'radio', 'data-difficulty': option, text: difficulties[option].label });
    attachRipple(chip);
    chip.addEventListener('click', () => {
      difficulty = option;
      ctx.actions.tapFeedback();
      syncChips();
    });
    return chip;
  });
  const syncChips = (): void => chips.forEach((chip) => chip.setAttribute('aria-checked', String(chip.dataset.difficulty === difficulty)));
  const difficultyRow = h('div', { class: 'endScreen__difficulty', role: 'radiogroup', 'aria-label': 'Dificultad de la revancha' }, chips);
  const storyLine = (line: StoryLine): HTMLElement =>
    h('p', { class: 'endScreen__line' }, [h('span', { class: 'endScreen__lineIcon', 'aria-hidden': 'true' }, [speakerPortrait(line.icon)]), h('span', {}, [h('strong', { text: `${line.speaker}: ` }), line.text])]);
  const card = h('div', { class: 'endScreen__card' }, [
    h('div', { class: 'endScreen__masthead' }, [h('p', { class: 'endScreen__paper', 'aria-hidden': 'true', text: 'La Plaza' }), eyebrow]),
    title,
    subtitle,
    stars,
    stats,
    tip,
    outro,
    difficultyRow,
    rematch,
    change,
  ]);
  const el = h('div', { class: 'endScreen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'endTitle', hidden: true }, [card]);

  // Resumen de misión: mientras cuenta, los botones esperan; un toque en la tarjeta lo salta.
  let skipSummary: (() => void) | null = null;
  let closeClipping: (() => void) | null = null;
  card.addEventListener('click', (event) => {
    if (!skipSummary || (event.target instanceof Element && event.target.closest('button'))) return;
    skipSummary();
  });
  const lockButtons = (locked: boolean): void => {
    card.classList.toggle('is-revealing', locked);
    rematch.disabled = locked;
    change.disabled = locked;
  };

  rematch.addEventListener('click', () => {
    replayClass(rematch, 'is-pressed');
    const state = ctx.store.getState();
    if (state.chapterId && state.match.phase === 'won') ctx.actions.openStory(nextChapter(state.chapterId)?.id ?? null);
    else ctx.actions.rematch(difficulty);
  });

  const stat = (label: string, value: string): HTMLElement => h('div', { class: 'endScreen__stat' }, [h('dt', { text: label }), h('dd', { text: value })]);
  const show = (state: GameState): void => {
    const phase = state.match.phase;
    if (phase !== 'won' && phase !== 'lost') {
      closeClipping?.();
      el.hidden = true;
      el.classList.remove('is-open');
      return;
    }
    const s = state.match.stats;
    difficulty = state.match.difficulty;
    syncChips();
    el.dataset.phase = phase;
    title.textContent = phase === 'won' ? '¡Victoria!' : 'Esta vez no';
    const map = getMap(state.mapId);
    const chapter = getChapter(state.chapterId);
    const mission = chapter?.mission;
    eyebrow.textContent = chapter ? `Capítulo ${chapter.number} · ${chapter.title}` : map.name;
    subtitle.textContent = mission?.script
      ? phase === 'won'
        ? mission.goal
        : 'La columna se desarmó. Reagrupate y probá de nuevo.'
      : headlines[phase][state.match.reason ?? 'base'](map.objective.name);
    const script = mission?.script;
    const made = state.sideGoals.filter((goal) => goal.status === 'done');
    const result = script ? missionResult(s, state.match.elapsed, missionPar(script), phase === 'won') : null;
    const earned = result ? result.stars : starsFor(state);
    stars.setAttribute('aria-label', `${earned} de 3 estrellas`);
    stars.hidden = phase !== 'won';
    const starEls = [...stars.children] as HTMLElement[];
    closeClipping?.();
    skipSummary?.();
    skipSummary = null;
    card.classList.remove('is-behind');
    if (result) {
      const rows: SummaryRow[] = [
        { label: 'Tiempo', value: Math.floor(state.match.elapsed), format: formatClock },
        { label: 'Se sumaron', value: s.produced },
        { label: 'Tropas perdidas', value: s.losses },
        { label: 'Bajas rivales', value: s.kills },
        { label: 'Ayudas encontradas', value: s.specials },
        ...(made.length ? [{ label: 'Changas hechas', value: made.length }] : []),
        ...(s.destroyed > 0 ? [{ label: 'Vallas derribadas', value: s.destroyed }] : []),
        ...(phase === 'won' ? [{ label: 'Puntaje', value: result.score, big: true }] : []),
      ];
      stars.title = [result.fast ? 'Rápido' : `Más rápido que ${formatClock(result.par)}`, result.careful ? 'Cuidaste a la columna' : 'Perdé menos de los que se suman'].join(' · ');
      lockButtons(true);
      const still = state.preferences.reducedMotion;
      const startSummary = (): void => {
        card.classList.remove('is-behind');
        skipSummary = playSummary({
          list: stats,
          rows,
          stars: starEls,
          earned,
          still,
          onRow: () => ctx.events.emit('uiSound', { id: 'coin' }),
          onStar: (_, last) => ctx.actions.feel(last && earned === 3 ? 'levelUp' : 'capture'),
          onDone: () => {
            skipSummary = null;
            lockButtons(false);
            rematch.focus({ preventScroll: true });
          },
        });
      };
      // Al ganar, primero la tapa del diario cuenta lo que pasó; después, el resumen.
      const clipping = phase === 'won' ? clippingFor(state.chapterId) : undefined;
      if (clipping) {
        card.classList.add('is-behind');
        closeClipping = showClipping(el, clipping, {
          still,
          onLand: () => ctx.events.emit('uiSound', { id: 'clipping' }),
          onClose: () => {
            closeClipping = null;
            startSummary();
          },
        });
      } else startSummary();
    } else {
      lockButtons(false);
      stars.title = '';
      starEls.forEach((star, i) => star.classList.toggle('is-earned', i < earned));
      const lines = [['Puntos tomados', s.captured], ['Producidas', s.produced], ['Edificios derribados', s.destroyed]];
      stats.replaceChildren(
        stat('Tiempo', formatClock(state.match.elapsed)),
        stat('Bajas rivales', String(s.kills)),
        stat('Tropas perdidas', String(s.losses)),
        ...lines.map(([label, value]) => stat(String(label), String(value))),
      );
    }
    tip.textContent = phase === 'won' ? `${difficulties[state.match.difficulty].label} superado. ¿Subimos la vara?` : pickTip(tipsFor(ctx.faction, map.objective.name), state.match.elapsed);
    const daily = dailyLine(state);
    if (daily) {
      eyebrow.textContent = `Desafío del día · ${map.name}`;
      tip.textContent = daily.text;
    }
    tip.classList.toggle('is-daily', Boolean(daily));
    tip.classList.toggle('is-met', Boolean(daily?.met));
    tip.hidden = Boolean(mission);
    outro.hidden = !mission;
    outro.replaceChildren(...(mission ? (phase === 'won' ? mission.victory : mission.defeat).map(storyLine) : []));
    // Lo que las changas dejan para la próxima misión se cuenta acá, que es cuando dan ganas de seguir.
    const favors = phase === 'won' && state.chapterId ? favorTexts(state.chapterId, made.map((goal) => goal.id)) : [];
    outro.append(...favors.map((text) => h('p', { class: 'endScreen__favor', text: `Para la próxima: ${text}` })));
    difficultyRow.hidden = Boolean(mission);
    const hasNext = Boolean(chapter && nextChapter(chapter.id));
    const storyWon = script ? (hasNext ? 'Siguiente misión' : 'Ver capítulos') : hasNext ? 'Seguir la historia' : 'Ver capítulos';
    rematch.firstElementChild!.textContent = mission ? (phase === 'won' ? storyWon : 'Reintentar') : phase === 'won' ? 'Jugar otra' : 'Revancha';
    change.textContent = script ? 'Volver al menú' : 'Menú principal';
    el.hidden = false;
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      if (!rematch.disabled) rematch.focus({ preventScroll: true });
    });
  };

  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden || event.key !== 'Enter') return;
    if (skipSummary) {
      event.preventDefault();
      skipSummary();
      return;
    }
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    rematch.click();
  };
  window.addEventListener('keydown', onKey);
  const unsub = ctx.store.select((s) => s.match.phase, () => show(ctx.store.getState()));
  show(ctx.store.getState());
  return {
    el,
    destroy: () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    },
  };
}
