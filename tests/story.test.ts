import { describe, expect, it, vi } from 'vitest';
import { GameActions } from '../src/core/actions';
import { GameClock } from '../src/core/gameClock';
import { createGameEvents } from '../src/core/events';
import { createInitialState } from '../src/core/gameState';
import { createHaptics } from '../src/core/haptics';
import { loadProgress, saveProgress } from '../src/core/preferences';
import { createStore } from '../src/core/store';
import { factions } from '../src/factions';
import { allMaps } from '../src/maps';
import { difficultyOrder } from '../src/match/rules';
import { chapterStatus, chapters, getChapter, nextChapter } from '../src/story/chapters';

const realNames = /per[oó]n|evita|eva duarte|milei|macri|kirchner|cristina|n[eé]stor|bullrich|kicillof|moyano|guevara|\bche\b|alberto|massa|larreta|villarruel/i;

const memoryStorage = (): Storage => {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
};

describe('modo historia', () => {
  it('cada capítulo apunta a facciones, líderes y mapas que existen', () => {
    const mapIds = allMaps.map((map) => map.id);
    expect(new Set(chapters.map((chapter) => chapter.id)).size).toBe(chapters.length);
    chapters.forEach((chapter, index) => {
      expect(chapter.number).toBe(index + 1);
      expect(factions[chapter.factionId]).toBeDefined();
      expect(mapIds).toContain(chapter.mapId);
      const mission = chapter.mission;
      if (!mission) return;
      expect(factions[chapter.factionId].leaders.map((leader) => leader.id)).toContain(mission.leaderId);
      expect(factions[mission.enemyFactionId].leaders.map((leader) => leader.id)).toContain(mission.enemyLeaderId);
      expect(mission.enemyFactionId).not.toBe(chapter.factionId);
      expect(mission.briefing.length).toBeGreaterThanOrEqual(3);
      expect(mission.victory.length).toBeGreaterThan(0);
      expect(mission.defeat.length).toBeGreaterThan(0);
    });
    expect(chapters[0].mission).toBeDefined();
  });

  it('los cinco capítulos se juegan, con otra facción cada uno y dificultad que no baja', () => {
    expect(chapters.every((chapter) => chapter.mission)).toBe(true);
    expect(new Set(chapters.map((chapter) => chapter.factionId)).size).toBe(chapters.length);
    const levels = chapters.map((chapter) => difficultyOrder.indexOf(chapter.mission!.difficulty));
    levels.slice(1).forEach((level, index) => expect(level).toBeGreaterThanOrEqual(levels[index]));
    expect(chapters.at(-1)!.mission!.difficulty).toBe('hard');
  });

  it('los textos usan personajes parodia, nunca nombres reales', () => {
    chapters.forEach((chapter) => {
      const mission = chapter.mission;
      const lines = mission ? [...mission.briefing, ...Object.values(mission.beats), ...mission.victory, ...mission.defeat] : [];
      const text = [chapter.title, chapter.teaser, mission?.goal ?? '', ...lines.map((line) => `${line.speaker} ${line.text}`)].join(' ');
      expect(text).not.toMatch(realNames);
    });
  });

  it('el capítulo 1 está abierto, cada uno espera al anterior y uno sin misión dice próximamente', () => {
    const [first] = chapters;
    expect(chapterStatus(first, [])).toBe('open');
    expect(chapterStatus(first, ['cap1'])).toBe('cleared');
    const fake = { ...chapters[1], mission: first.mission };
    expect(chapterStatus(fake, [])).toBe('locked');
    expect(chapterStatus(fake, ['cap1'])).toBe('open');
    expect(chapterStatus(chapters[1], ['cap1'])).toBe('open');
    expect(chapterStatus({ ...chapters[1], mission: undefined }, ['cap1'])).toBe('soon');
    expect(nextChapter('cap1')?.id).toBe('cap2');
    expect(nextChapter('cap5')).toBeUndefined();
    expect(getChapter('noExiste')).toBeUndefined();
  });

  it('el progreso guarda los capítulos ganados y tolera datos viejos', () => {
    const storage = memoryStorage();
    storage.setItem('tia.progress', JSON.stringify({ wins: 3 }));
    expect(loadProgress(storage)).toEqual({ wins: 3, chapters: [], daily: { last: null, streak: 0, best: 0 }, stars: {}, changas: {}, medals: {} });
    saveProgress(storage, { wins: 4, chapters: ['cap1'], daily: { last: '2026-12-12', streak: 2, best: 5 }, stars: { dic1: 2 }, changas: { dic1: ['bombo'] }, medals: { dic1: 'hard' } });
    expect(loadProgress(storage)).toEqual({ wins: 4, chapters: ['cap1'], daily: { last: '2026-12-12', streak: 2, best: 5 }, stars: { dic1: 2 }, changas: { dic1: ['bombo'] }, medals: { dic1: 'hard' } });
    storage.setItem('tia.progress', JSON.stringify({ wins: 1, chapters: ['cap1', 7], stars: { dic1: 9, dic2: 'x', dic3: 3 } }));
    expect(loadProgress(storage).chapters).toEqual(['cap1']);
    expect(loadProgress(storage).stars).toEqual({ dic3: 3 });
  });

  it('arrancar un capítulo fija facción, líder, rival, mapa y dificultad; la revancha lo conserva', () => {
    const store = createStore(createInitialState('derecha', { haptics: true, reducedMotion: false, sfxVolume: 0.8, musicVolume: 0.5 }, { phase: 'setup' }));
    const events = createGameEvents();
    const actions = new GameActions(store, events, createHaptics({ vibrate: vi.fn(() => true) }), new GameClock(() => 0));
    const requested = vi.fn();
    events.on('storyRequested', requested);
    actions.startChapter('cap1');
    expect(store.getState()).toMatchObject({
      chapterId: 'cap1',
      factionId: 'peronismo',
      leaderId: 'laAbanderada',
      enemyFactionId: 'liberales',
      enemyLeaderId: 'elIngeniero',
      mapId: 'plazaDeMayo',
      match: { phase: 'playing', difficulty: 'easy' },
    });
    actions.endMatch('lost', 'base');
    actions.rematch('easy');
    expect(store.getState().chapterId).toBe('cap1');
    actions.openStory('cap2');
    expect(store.getState().match.phase).toBe('setup');
    expect(requested).toHaveBeenCalledWith({ chapterId: 'cap2' });
    actions.startChapter('noExiste');
    expect(store.getState().match.phase).toBe('setup');
    actions.startChapter('cap2');
    expect(store.getState()).toMatchObject({ chapterId: 'cap2', factionId: 'zurdos', leaderId: 'laDelegada', enemyFactionId: 'derecha', mapId: 'nueveDeJulio' });
    actions.openSetup();
    actions.startMatch({ factionId: 'k', rival: 'derecha', difficulty: 'normal', mapId: 'cordoba' });
    expect(store.getState().chapterId).toBeNull();
  });
});
