import { factions } from '../../factions';
import { getMap } from '../../maps';
import type { CampaignChapter } from '../../story/campaign';
import { chapterStatus, type ChapterDef, type ChapterStatus } from '../../story/chapters';
import type { Difficulty } from '../../match/rules';
import { attachRipple, h, replayClass } from '../dom';
import { storyIcon } from '../pixel/storyIcons';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { mapPreview } from './mapPreview';

export const badges: Record<ChapterStatus, string> = { cleared: 'Jugado', open: 'Disponible', locked: 'Bloqueado', soon: 'Próximamente' };
const badgeIcons: Partial<Record<ChapterStatus, PixelIcon>> = { cleared: 'check', open: 'play', locked: 'lock' };

/** Estado de un capítulo de la campaña a partir de sus misiones. */
export function campaignStatus(chapter: CampaignChapter, cleared: readonly string[]): ChapterStatus {
  if (!chapter.missions.length) return 'soon';
  if (chapter.missions.every((mission) => cleared.includes(mission.id))) return 'cleared';
  return chapterStatus(chapter.missions[0], cleared) === 'locked' ? 'locked' : 'open';
}

/** Medalla por dificultad, como en Age of Empires II: bronce, plata y oro. */
const medalNames: Record<Difficulty, string> = { easy: 'Bronce', normal: 'Plata', hard: 'Oro' };
const medalIcons = { easy: 'medalBronze', normal: 'medalSilver', hard: 'medalGold' } as const;

/** Lo mejor que se hizo en una misión. */
export interface MissionRecord {
  stars?: number;
  medal?: Difficulty;
  changas?: { done: number; total: number };
}

interface CardOptions {
  status: ChapterStatus;
  color: string;
  art: Node;
  number: string;
  title: string;
  teaser: string;
  meta: string;
  /** 0..1: cuánto se jugó (barra bajo el título). */
  progress?: number;
  /** Mejores estrellas (1..3), medalla y changas de la misión, si ya se ganó. */
  record?: MissionRecord;
  id: string;
  /** Qué falta para abrirla: se lee en el sello de la tarjeta. */
  lockedReason?: string;
  /** Tocaron una que todavía no se abre. */
  onLocked(): void;
  onPick(): void;
}

/** Lo que dice y hace una tarjeta cerrada. */
export interface LockedCard {
  reason: string;
  onLocked(): void;
}

/** Tarjeta de la pantalla de historia: capítulo, misión o el Camino a la Rosada. */
export function storyCard(options: CardOptions): HTMLElement {
  const { status } = options;
  const parts: Node[] = [
    h('span', { class: 'story__chapterArt', 'aria-hidden': 'true' }, [options.art]),
    h('span', { class: 'story__chapterNumber', text: options.number }),
    h('span', { class: 'story__chapterTitle', text: options.title }),
    h('span', { class: 'story__chapterTeaser', text: options.teaser }),
    h('span', { class: 'story__chapterMeta', text: options.meta }),
  ];
  if (options.progress !== undefined) {
    const bar = h('span', { class: 'story__progress', 'aria-hidden': 'true' }, [h('span', { class: 'story__progressFill' })]);
    bar.style.setProperty('--progress', String(options.progress));
    parts.push(bar);
  }
  const { stars: earned, medal, changas } = options.record ?? {};
  if (earned) {
    parts.push(
      h('span', { class: 'story__stars', role: 'img', 'aria-label': `${earned} de 3 estrellas` }, [0, 1, 2].map((i) => h('span', { class: `story__star${i < earned ? ' is-earned' : ''}`, 'aria-hidden': 'true' }))),
    );
  }
  if (medal) {
    const extra = changas?.total ? ` · changas ${changas.done} de ${changas.total}` : '';
    parts.push(h('span', { class: 'story__medal' }, [storyIcon(medalIcons[medal]), `${medalNames[medal]}${extra}`]));
  }
  const badgeIcon = badgeIcons[status];
  const badge = status === 'locked' ? (options.lockedReason ?? badges.locked) : badges[status];
  parts.push(h('span', { class: 'story__badge' }, badgeIcon ? [pixelIcon(badgeIcon), badge] : [badge]));
  const closed = status === 'locked' || status === 'soon';
  const button = h('button', { class: 'story__chapter', type: 'button', 'data-chapter': options.id, 'data-status': status, 'aria-disabled': String(closed) }, parts);
  button.style.setProperty('--chapterColor', options.color);
  attachRipple(button);
  button.addEventListener('click', () => {
    if (!closed) return options.onPick();
    replayClass(button, 'is-denied');
    options.onLocked();
  });
  return h('li', {}, [button]);
}

/** Arte de un capítulo de la campaña: el año grande sobre su color. */
export const yearArt = (chapter: CampaignChapter): HTMLElement => h('span', { class: 'story__year', text: chapter.year });

/** Tarjeta de una misión o de un capítulo del Camino (con la vista previa del mapa). */
export function missionCard(chapter: ChapterDef, status: ChapterStatus, label: string, onPick: () => void, locked: LockedCard, record?: MissionRecord): HTMLElement {
  const faction = factions[chapter.factionId];
  const map = getMap(chapter.mapId);
  return storyCard({
    status,
    color: faction.palette.primary,
    art: mapPreview(map),
    number: label,
    title: chapter.title,
    teaser: chapter.teaser,
    meta: chapter.mission?.script ? map.name : `${faction.name} · ${map.name}`,
    id: chapter.id,
    lockedReason: locked.reason,
    onLocked: locked.onLocked,
    record,
    onPick,
  });
}
