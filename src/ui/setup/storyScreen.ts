import type { GameActions } from '../../core/actions';
import type { EventBus, GameEvents } from '../../core/events';
import type { GameState } from '../../core/gameState';
import { loadProgress, safeStorage } from '../../core/preferences';
import type { Store } from '../../core/store';
import { factions, getLeader } from '../../factions';
import { getMap } from '../../maps';
import { chapters, chapterStatus, getChapter, type ChapterDef, type ChapterStatus } from '../../story/chapters';
import { attachRipple, h, replayClass } from '../dom';
import { mapPreview } from './mapPreview';

const badges: Record<ChapterStatus, string> = { cleared: '✓ Jugado', open: '▶ Disponible', locked: '🔒 Bloqueado', soon: 'Próximamente' };

export interface StoryScreen {
  el: HTMLElement;
  open(): void;
  destroy(): void;
}

/**
 * Modo historia "Camino a la Rosada": lista de capítulos y, al elegir uno, la charla previa
 * con los personajes, el objetivo y el botón para arrancar. Va encima de la elección de facción.
 */
export function createStoryScreen(store: Store<GameState>, actions: GameActions, events: EventBus<GameEvents>): StoryScreen {
  let current: ChapterDef | null = null;
  const cleared = (): string[] => loadProgress(safeStorage()).chapters;

  const back = h('button', { class: 'story__back', type: 'button', 'aria-label': 'Volver' }, [h('span', { 'aria-hidden': 'true', text: '‹' }), h('span', { text: 'Volver' })]);
  attachRipple(back);
  const eyebrow = h('p', { class: 'story__eyebrow' });
  const title = h('h2', { class: 'story__title', id: 'storyTitle' });
  const list = h('ol', { class: 'story__chapters' });
  const briefing = h('section', { class: 'story__briefing', hidden: true });
  const play = h('button', { class: 'story__play', type: 'button', 'data-key': 'Enter', hidden: true }, [h('span', { text: 'Empezar capítulo' })]);
  attachRipple(play);
  const card = h('div', { class: 'story__card' }, [h('header', { class: 'story__header' }, [back, h('div', {}, [eyebrow, title])]), list, briefing, play]);
  const el = h('div', { class: 'story', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'storyTitle', hidden: true }, [card]);

  const chapterCard = (chapter: ChapterDef, status: ChapterStatus): HTMLElement => {
    const faction = factions[chapter.factionId];
    const button = h('button', { class: 'story__chapter', type: 'button', 'data-chapter': chapter.id, 'data-status': status, 'aria-disabled': String(status === 'locked' || status === 'soon') }, [
      h('span', { class: 'story__chapterArt', 'aria-hidden': 'true' }, [mapPreview(getMap(chapter.mapId))]),
      h('span', { class: 'story__chapterNumber', text: `Capítulo ${chapter.number}` }),
      h('span', { class: 'story__chapterTitle', text: chapter.title }),
      h('span', { class: 'story__chapterTeaser', text: chapter.teaser }),
      h('span', { class: 'story__chapterMeta', text: `${faction.name} · ${getMap(chapter.mapId).name}` }),
      h('span', { class: 'story__badge', text: badges[status] }),
    ]);
    button.style.setProperty('--chapterColor', faction.palette.primary);
    attachRipple(button);
    button.addEventListener('click', () => {
      if (status === 'soon') return actions.notify('Este capítulo se está escribiendo');
      if (status === 'locked') return actions.notify(`Primero jugá el capítulo ${chapter.number - 1}`);
      actions.tapFeedback();
      showBriefing(chapter);
    });
    return h('li', {}, [button]);
  };

  const showList = (): void => {
    current = null;
    const done = cleared();
    const count = chapters.filter((chapter) => done.includes(chapter.id)).length;
    eyebrow.textContent = count === chapters.length ? 'Modo historia · Camino completo 🏆' : `Modo historia · ${count} de ${chapters.length}`;
    title.textContent = 'Camino a la Rosada';
    list.replaceChildren(...chapters.map((chapter) => chapterCard(chapter, chapterStatus(chapter, done))));
    list.hidden = false;
    briefing.hidden = true;
    play.hidden = true;
    replayClass(list, 'is-swapped');
  };

  const showBriefing = (chapter: ChapterDef): void => {
    const mission = chapter.mission;
    if (!mission) return;
    current = chapter;
    const faction = factions[chapter.factionId];
    const leader = getLeader(chapter.factionId, mission.leaderId);
    eyebrow.textContent = `Capítulo ${chapter.number} · ${getMap(chapter.mapId).name}`;
    title.textContent = chapter.title;
    briefing.style.setProperty('--chapterColor', faction.palette.primary);
    briefing.replaceChildren(
      h('ol', { class: 'story__dialogue' }, mission.briefing.map((line, index) => {
        const item = h('li', { class: 'story__line' }, [
          h('span', { class: 'story__lineIcon', 'aria-hidden': 'true', text: line.icon }),
          h('span', { class: 'story__lineBody' }, [h('strong', { class: 'story__speaker', text: line.speaker }), h('span', { text: line.text })]),
        ]);
        item.style.setProperty('--i', String(index));
        return item;
      })),
      h('div', { class: 'story__goal' }, [h('strong', { text: 'Objetivo' }), h('span', { text: mission.goal })]),
      h('p', { class: 'story__setup', text: `Jugás con ${faction.name} y ${leader.icon} ${leader.name} (${leader.perk.toLowerCase()}). Rival: ${factions[mission.enemyFactionId].name}.` }),
    );
    list.hidden = true;
    briefing.hidden = false;
    play.hidden = false;
    replayClass(briefing, 'is-swapped');
    play.focus({ preventScroll: true });
  };

  const close = (): void => {
    el.classList.remove('is-open');
    el.hidden = true;
  };

  const open = ({ chapterId }: { chapterId: string | null } = { chapterId: null }): void => {
    el.hidden = false;
    showList();
    const chapter = getChapter(chapterId);
    if (chapter && chapterStatus(chapter, cleared()) === 'open') showBriefing(chapter);
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      back.focus({ preventScroll: true });
    });
  };

  back.addEventListener('click', () => {
    actions.tapFeedback();
    if (current) showList();
    else close();
  });
  play.addEventListener('click', () => {
    if (!current) return;
    replayClass(play, 'is-pressed');
    const id = current.id;
    close();
    actions.startChapter(id);
  });

  // Va en captura para que la elección de facción (debajo) no reciba Enter, Escape ni flechas.
  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden || !['Escape', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      back.click();
    } else if (event.key === 'Enter' && current && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      play.click();
    }
  };
  window.addEventListener('keydown', onKey, true);
  const unsubs = [
    events.on('storyRequested', open),
    store.select(
      (state) => state.match.phase,
      (phase) => phase !== 'setup' && close(),
    ),
  ];

  return {
    el,
    open,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      window.removeEventListener('keydown', onKey, true);
    },
  };
}

