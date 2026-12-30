import type { FactionId } from '../factions/types';
import type { Difficulty } from '../match/rules';
import { hapticLevels, type HapticLevel } from './haptics';
import type { MatchMode } from './teams';

/** Preferencias del jugador persistidas en localStorage (con fallback si no hay storage). */
export interface Preferences {
  haptics: boolean;
  /** Fuerza de la vibración; media si falta. */
  hapticLevel?: HapticLevel;
  reducedMotion: boolean;
  /** 0..1 */
  sfxVolume: number;
  /** 0..1 */
  musicVolume: number;
  /** Táctil: mostrar el joystick de la cámara (sí, si falta). Arrastrar el mapa anda siempre. */
  joystick?: boolean;
  /** Táctil: botonera a la izquierda y joystick a la derecha, para jugar con la zurda. */
  leftHanded?: boolean;
  /** Celular: entrar a pantalla completa al empezar una partida (sí, si falta). */
  fullscreen?: boolean;
}

/** Ajustes de sí o no que solo cambian cómo se juega en el celular. */
export type TouchSwitch = 'joystick' | 'leftHanded' | 'fullscreen';

/** Lo que vale cada interruptor táctil cuando nunca se tocó. */
export const touchDefaults: Record<TouchSwitch, boolean> = { joystick: true, leftHanded: false, fullscreen: true };

export const touchSwitch = (preferences: Preferences, key: TouchSwitch): boolean => preferences[key] ?? touchDefaults[key];

export const hapticLevelOf = (preferences: Preferences): HapticLevel =>
  preferences.hapticLevel && hapticLevels.includes(preferences.hapticLevel) ? preferences.hapticLevel : 'medium';

export type VolumeChannel = 'sfxVolume' | 'musicVolume';

const storageKey = 'tia.preferences';

/** En iframes con sandbox, el solo hecho de leer window.localStorage puede tirar error. */
export function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadPreferences(storage: Storage | undefined, prefersReducedMotion: boolean): Preferences {
  const defaults: Preferences = { haptics: true, reducedMotion: prefersReducedMotion, sfxVolume: 0.8, musicVolume: 0.5 };
  try {
    const raw = storage?.getItem(storageKey);
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Preferences>) } : defaults;
  } catch {
    return defaults;
  }
}

export function savePreferences(storage: Storage | undefined, preferences: Preferences): void {
  try {
    storage?.setItem(storageKey, JSON.stringify(preferences));
  } catch {
    /* modo privado o storage lleno: no es crítico */
  }
}

/** La última partida elegida: la pantalla de elección arranca desde ahí. */
export interface LastSetup {
  factionId: FactionId;
  /** null: rival al azar. */
  enemyFactionId: FactionId | null;
  difficulty: Difficulty;
  mapId: string;
  leaderId: string;
  mode?: MatchMode;
}

const setupKey = 'tia.lastSetup';

export function loadLastSetup(storage: Storage | undefined): Partial<LastSetup> {
  try {
    const raw = storage?.getItem(setupKey);
    return raw ? (JSON.parse(raw) as Partial<LastSetup>) : {};
  } catch {
    return {};
  }
}

export function saveLastSetup(storage: Storage | undefined, setup: LastSetup): void {
  try {
    storage?.setItem(setupKey, JSON.stringify(setup));
  } catch {
    /* no es crítico */
  }
}

/** Lo que el jugador fue logrando entre partidas (abre el mapa bonus y los capítulos). */
/** Desafío del día: último día cumplido ("AAAA-MM-DD"), racha actual y mejor racha. */
export interface DailyRecord {
  last: string | null;
  streak: number;
  best: number;
}

export const emptyDaily = (): DailyRecord => ({ last: null, streak: 0, best: 0 });

export interface Progress {
  wins: number;
  /** Capítulos del modo historia ganados (ids). */
  chapters: string[];
  /** Desafío del día: último cumplido y racha. */
  daily: DailyRecord;
  /** Mejores estrellas por misión del modo historia (id → 1..3). */
  stars: Record<string, number>;
  /** Changas hechas por misión (id → ids de changas). Dejan favores en la misión siguiente. */
  changas: Record<string, string[]>;
  /** Dificultad más alta con la que se ganó cada misión (bronce, plata u oro). */
  medals: Record<string, Difficulty>;
}

const medalOrder: Difficulty[] = ['easy', 'normal', 'hard'];

/** La mejor de dos medallas. */
export const bestMedal = (a: Difficulty | undefined, b: Difficulty): Difficulty => (a && medalOrder.indexOf(a) > medalOrder.indexOf(b) ? a : b);

function parseChangas(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([id, value]) => (Array.isArray(value) ? [[id, value.filter((item): item is string => typeof item === 'string')]] : [])),
  );
}

function parseMedals(raw: unknown): Record<string, Difficulty> {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((entry): entry is [string, Difficulty] => medalOrder.includes(entry[1] as Difficulty)));
}

function parseStars(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const stars: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = Math.floor(Number(value));
    if (n >= 1 && n <= 3) stars[id] = n;
  }
  return stars;
}

function parseDaily(raw: unknown): DailyRecord {
  const value = (raw ?? {}) as Partial<DailyRecord>;
  const streak = Math.max(0, Math.floor(Number(value.streak) || 0));
  return { last: typeof value.last === 'string' ? value.last : null, streak, best: Math.max(streak, Math.floor(Number(value.best) || 0)) };
}

const progressKey = 'tia.progress';

export function loadProgress(storage: Storage | undefined): Progress {
  try {
    const raw = storage?.getItem(progressKey);
    const parsed = raw ? (JSON.parse(raw) as Partial<Progress>) : {};
    const chapters = Array.isArray(parsed.chapters) ? parsed.chapters.filter((id): id is string => typeof id === 'string') : [];
    return { wins: Math.max(0, Number(parsed.wins) || 0), chapters, daily: parseDaily(parsed.daily), stars: parseStars(parsed.stars), changas: parseChangas(parsed.changas), medals: parseMedals(parsed.medals) };
  } catch {
    return { wins: 0, chapters: [], daily: emptyDaily(), stars: {}, changas: {}, medals: {} };
  }
}

export function saveProgress(storage: Storage | undefined, progress: Progress): void {
  try {
    storage?.setItem(progressKey, JSON.stringify(progress));
  } catch {
    /* no es crítico */
  }
}
