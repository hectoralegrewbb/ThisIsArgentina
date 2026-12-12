/** Preferencias del jugador persistidas en localStorage (con fallback si no hay storage). */
export interface Preferences {
  haptics: boolean;
  reducedMotion: boolean;
}

const storageKey = 'tia.preferences';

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
