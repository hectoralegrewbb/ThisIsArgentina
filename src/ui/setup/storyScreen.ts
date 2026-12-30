import type { GameActions } from '../../core/actions';
import type { EventBus, GameEvents } from '../../core/events';
import type { GameState } from '../../core/gameState';
import { loadProgress, safeStorage } from '../../core/preferences';
import type { Store } from '../../core/store';
import { factions, getLeader } from '../../factions';
import { getMap } from '../../maps';
import { sideGoalsOf } from '../../story/campaign/changas';
import { campaign, campaignChapterOf, type CampaignChapter } from '../../story/campaign';
import { chapters, chapterStatus, getChapter, type ChapterDef, type StoryLine } from '../../story/chapters';
import { attachRipple, h, replayClass } from '../dom';
import { storyIcon } from '../pixel/storyIcons';
import { speakerFaction, speakerPortrait } from '../speakerPortrait';
import { createMissionOptions, type MissionChoice } from './missionOptions';
import { campaignStatus, missionCard, storyCard, yearArt } from './storyCards';

export interface StoryScreen {
  el: HTMLElement;
  open(): void;
  destroy(): void;
}

/** Dónde está parado el jugador: la portada, un capítulo de la campaña, el Camino o la charla previa. */
type View = { kind: 'home' } | { kind: 'campaign'; chapter: CampaignChapter } | { kind: 'road' } | { kind: 'briefing'; chapter: ChapterDef; from: View };

/**
 * Modo historia: la campaña "Historia argentina" (capítulos con misiones por objetivos) y el
 * "Camino a la Rosada" (escaramuzas). Al elegir una misión, la charla previa y el botón para arrancar.
 */
export function createStoryScreen(store: Store<GameState>, actions: GameActions, events: EventBus<GameEvents>): StoryScreen {
  let view: View = { kind: 'home' };
  /** Dificultad y entrada elegidas en la charla previa (solo misiones por objetivos). */
  let choice: MissionChoice | null = null;
  const cleared = (): string[] => loadProgress(safeStorage()).chapters;

  const back = h('button', { class: 'story__back plate', type: 'button', 'aria-label': 'Volver' }, [h('span', { 'aria-hidden': 'true', text: '‹' }), h('span', { text: 'Volver' })]);
  attachRipple(back);
  const eyebrow = h('p', { class: 'story__eyebrow' });
  const title = h('h2', { class: 'story__title', id: 'storyTitle' });
  const list = h('ol', { class: 'story__chapters' });
  const briefing = h('section', { class: 'story__briefing', hidden: true });
  const play = h('button', { class: 'story__play plate', type: 'button', 'data-key': 'Enter', hidden: true }, [h('span', { text: 'Empezar' })]);
  attachRipple(play);
  const foot = h('div', { class: 'story__foot', hidden: true }, [play]);
  const card = h('div', { class: 'story__card' }, [h('header', { class: 'story__header' }, [back, h('div', {}, [eyebrow, title])]), list, briefing, foot]);
  const el = h('div', { class: 'story', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'storyTitle', hidden: true }, [card]);

  const showList = (next: View, heading: string, label: string, items: HTMLElement[]): void => {
    view = next;
    eyebrow.textContent = label;
    title.textContent = heading;
    list.replaceChildren(...items);
    list.hidden = false;
    briefing.hidden = true;
    play.hidden = true;
    foot.hidden = true;
    replayClass(list, 'is-swapped');
  };

  const sectionLabel = (text: string): HTMLElement => h('li', { class: 'story__section', text });

  const showHome = (): void => {
    const done = cleared();
    const roadCount = chapters.filter((chapter) => done.includes(chapter.id)).length;
    const chapterCards = campaign.map((chapter) => {
      const status = campaignStatus(chapter, done);
      const played = chapter.missions.filter((mission) => done.includes(mission.id)).length;
      return storyCard({
        status,
        color: chapter.color,
        art: yearArt(chapter),
        number: `Capítulo ${chapter.number} · ${chapter.year}`,
        title: chapter.title,
        teaser: chapter.teaser,
        meta: chapter.missions.length ? `${played} de ${chapter.missions.length} misiones · ${chapter.mechanic}` : chapter.mechanic,
        progress: chapter.missions.length ? played / chapter.missions.length : undefined,
        id: chapter.id,
        lockedReason: `Terminá el capítulo ${chapter.number - 1}`,
        onLocked: () => actions.feel('denied'),
        onPick: () => {
          actions.tapFeedback();
          showCampaign(chapter);
        },
      });
    });
    const road = storyCard({
      status: roadCount === chapters.length ? 'cleared' : 'open',
      color: '#f6c445',
      art: h('span', { class: 'story__year story__year--icon' }, [storyIcon('casaRosada')]),
      number: 'Escaramuzas',
      title: 'Camino a la Rosada',
      teaser: 'Cinco plazas, cinco facciones y un sillón.',
      meta: `${roadCount} de ${chapters.length} capítulos`,
      progress: roadCount / chapters.length,
      id: 'camino',
      onLocked: () => actions.feel('denied'),
      onPick: () => {
        actions.tapFeedback();
        showRoad();
      },
    });
    showList({ kind: 'home' }, 'Elegí una historia', 'Modo historia', [sectionLabel('Historia argentina'), ...chapterCards, sectionLabel('Más historias'), road]);
  };

  const showCampaign = (chapter: CampaignChapter): void => {
    const done = cleared();
    const { stars: best, medals, changas } = loadProgress(safeStorage());
    const here: View = { kind: 'campaign', chapter };
    const cards = chapter.missions.map((mission, index) => {
      const status = chapterStatus(mission, done);
      return missionCard(
        mission,
        status,
        `Misión ${index + 1}`,
        () => {
          actions.tapFeedback();
          showBriefing(mission, here);
        },
        { reason: `Jugá la misión ${index}`, onLocked: () => actions.feel('denied') },
        { stars: best[mission.id], medal: medals[mission.id], changas: { done: changas[mission.id]?.length ?? 0, total: sideGoalsOf(mission.id).length } },
      );
    });
    showList(here, chapter.title, `Capítulo ${chapter.number} · ${chapter.year}`, cards);
    list.style.setProperty('--chapterColor', chapter.color);
  };

  const showRoad = (): void => {
    const done = cleared();
    const count = chapters.filter((chapter) => done.includes(chapter.id)).length;
    const here: View = { kind: 'road' };
    const cards = chapters.map((chapter) => {
      const status = chapterStatus(chapter, done);
      return missionCard(
        chapter,
        status,
        `Capítulo ${chapter.number}`,
        () => {
          actions.tapFeedback();
          showBriefing(chapter, here);
        },
        { reason: `Jugá el capítulo ${chapter.number - 1}`, onLocked: () => actions.feel('denied') },
      );
    });
    showList(here, 'Camino a la Rosada', count === chapters.length ? 'Modo historia · Camino completo' : `Modo historia · ${count} de ${chapters.length}`, cards);
  };

  const setupLine = (chapter: ChapterDef): string => {
    const mission = chapter.mission!;
    if (mission.cast) return mission.cast;
    const faction = factions[chapter.factionId];
    const leader = getLeader(chapter.factionId, mission.leaderId);
    return `Jugás con ${faction.name} y ${leader.name} (${leader.perk.toLowerCase()}). Rival: ${factions[mission.enemyFactionId].name}.`;
  };

  /** Una línea de la charla: el retrato y su globo. El que abre va a la izquierda y los demás le contestan enfrente. */
  const briefingLine = (line: StoryLine, index: number, lines: readonly StoryLine[]): HTMLElement => {
    const item = h('li', { class: 'story__line', 'data-side': line.speaker === lines[0].speaker ? 'left' : 'right' }, [
      h('span', { class: 'story__lineIcon', 'aria-hidden': 'true' }, [speakerPortrait(line.icon)]),
      h('span', { class: 'story__lineBody' }, [h('strong', { class: 'story__speaker', text: line.speaker }), h('span', { text: line.text })]),
    ]);
    item.style.setProperty('--i', String(index));
    item.style.setProperty('--speaker', factions[speakerFaction(line.icon)].palette.primary);
    return item;
  };

  const showBriefing = (chapter: ChapterDef, from: View): void => {
    const mission = chapter.mission;
    if (!mission) return;
    view = { kind: 'briefing', chapter, from };
    const parent = campaignChapterOf(chapter.id);
    const where = getMap(chapter.mapId).name;
    eyebrow.textContent = parent ? `${parent.title} · Misión ${parent.missions.indexOf(chapter) + 1} · ${where}` : `Capítulo ${chapter.number} · ${where}`;
    title.textContent = chapter.title;
    briefing.style.setProperty('--chapterColor', parent?.color ?? factions[chapter.factionId].palette.primary);
    const options = mission.script ? createMissionOptions(chapter.id, actions) : null;
    choice = options?.choice ?? null;
    briefing.replaceChildren(
      h('ol', { class: 'story__dialogue' }, mission.briefing.map(briefingLine)),
      h('div', { class: 'story__goal' }, [h('strong', { text: 'Objetivo' }), h('span', { text: mission.goal })]),
      h('p', { class: 'story__setup', text: setupLine(chapter) }),
      ...(options ? [options.el] : []),
    );
    list.hidden = true;
    briefing.hidden = false;
    play.hidden = false;
    foot.hidden = false;
    replayClass(briefing, 'is-swapped');
    play.focus({ preventScroll: true });
  };

  const showView = (target: View): void => {
    if (target.kind === 'home') showHome();
    else if (target.kind === 'campaign') showCampaign(target.chapter);
    else if (target.kind === 'road') showRoad();
    else showBriefing(target.chapter, target.from);
  };

  const close = (): void => {
    el.classList.remove('is-open');
    el.hidden = true;
    actions.setCurtain(false);
  };

  const open = ({ chapterId }: { chapterId: string | null } = { chapterId: null }): void => {
    el.hidden = false;
    actions.setCurtain(true);
    const chapter = getChapter(chapterId);
    const parent = campaignChapterOf(chapterId);
    if (parent) showCampaign(parent);
    else if (chapter) showRoad();
    else showHome();
    if (chapter && chapterStatus(chapter, cleared()) === 'open') showBriefing(chapter, view);
    requestAnimationFrame(() => {
      el.classList.add('is-open');
      back.focus({ preventScroll: true });
    });
  };

  back.addEventListener('click', () => {
    actions.tapFeedback();
    if (view.kind === 'briefing') showView(view.from);
    else if (view.kind === 'home') close();
    else showHome();
  });
  play.addEventListener('click', () => {
    if (view.kind !== 'briefing') return;
    replayClass(play, 'is-pressed');
    const id = view.chapter.id;
    close();
    actions.startChapter(id, choice ?? {});
  });

  // Va en captura para que la elección de facción (debajo) no reciba Enter, Escape ni flechas.
  const onKey = (event: KeyboardEvent): void => {
    if (el.hidden || !['Escape', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      back.click();
    } else if (event.key === 'Enter' && view.kind === 'briefing' && !(event.target instanceof HTMLButtonElement)) {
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
