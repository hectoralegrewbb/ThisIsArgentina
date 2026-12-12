import type { FactionId } from '../factions/types';
import type { Difficulty } from '../match/rules';

/** Preferencias del jugador persistidas en localStorage (con fallback si no hay storage). */
export interface Preferences {
  haptics: boolean;
  reducedMotion: boolean;
}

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
  const defaults: Preferences = { haptics: true, reducedMotion: prefersReducedMotion };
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
