import { safeStorage } from '../../core/preferences';
import type { HudContext } from './context';

export interface Lesson {
  id: string;
  text: string;
}

/** Lo que se aprende jugando con los dedos, de a una cosa por vez y en este orden. */
export const lessons: readonly Lesson[] = [
  { id: 'move', text: 'Tocá el piso para moverlos, o un rival para atacarlo' },
  { id: 'charge', text: 'Dos toques en el piso: van peleando con lo que se crucen' },
  { id: 'release', text: 'Un toque con dos dedos suelta la selección' },
  { id: 'turn', text: 'Girá dos dedos sobre el mapa para dar vuelta la plaza' },
];

export const nextLesson = (seen: readonly string[]): Lesson | null => lessons.find(({ id }) => !seen.includes(id)) ?? null;

const storageKey = 'tia.lessons';
const restMs = 12_000;
/** Primero se ve qué quedó elegido; el consejo llega un ratito después. */
const settleMs = 700;

function loadSeen(storage: Storage | undefined): string[] {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(storageKey) ?? '[]');
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveSeen(storage: Storage | undefined, seen: readonly string[]): void {
  try {
    storage?.setItem(storageKey, JSON.stringify(seen));
  } catch {
    /* no es crítico: se vuelve a contar */
  }
}

const talking = (): boolean => Boolean(document.querySelector('.storyBubble:not([hidden])'));

/**
 * Enseña los gestos en el momento en que sirven: cada vez que se elige tropa propia con el dedo
 * suma un consejo, uno solo y una única vez en la vida. Con mouse no aparece, y si un personaje
 * está hablando queda para la próxima.
 */
export function bindTouchCoach({ store, actions }: Pick<HudContext, 'store' | 'actions'>, storage: Storage | undefined = safeStorage(), someoneTalks: () => boolean = talking): () => void {
  const seen = loadSeen(storage);
  let lastAt = -Infinity;
  let timer = 0;
  const unsub = store.select(
    (s) => s.match.phase === 'playing' && s.selection.some((unit) => unit.team === 'player'),
    (selected) => {
      window.clearTimeout(timer);
      const lesson = nextLesson(seen);
      if (!selected || !lesson || document.body.dataset.input !== 'touch' || performance.now() - lastAt < restMs) return;
      timer = window.setTimeout(() => {
        if (someoneTalks()) return;
        lastAt = performance.now();
        seen.push(lesson.id);
        saveSeen(storage, seen);
        actions.notify(lesson.text);
      }, settleMs);
    },
  );
  return () => {
    window.clearTimeout(timer);
    unsub();
  };
}
