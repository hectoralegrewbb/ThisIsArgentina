/**
 * Haptics vía navigator.vibrate con fallback silencioso (iOS Safari y escritorio no vibran).
 * Patrones cortos: la vibración acompaña, no molesta.
 */
export const hapticPatterns = {
  tap: 8,
  select: [6, 30, 10],
  confirm: [12, 40, 18],
  ability: [20, 30, 40],
  levelUp: [30, 50, 30, 50, 80],
  denied: [40, 30, 40],
  boxSelect: [5, 25, 5, 25, 10],
  order: [10, 25, 14],
  attack: [22, 20, 32],
  capture: [14, 40, 14, 40, 30],
  relic: [10, 30, 10, 30, 24],
  alert: [60, 60, 60],
  victory: [40, 60, 40, 60, 40, 60, 160],
  defeat: [120, 80, 200],
  turn: [10, 30, 24],
} as const;

export type HapticKind = keyof typeof hapticPatterns;

interface VibrateCapable {
  vibrate?: (pattern: number | number[]) => boolean;
}

export interface Haptics {
  play(kind: HapticKind): boolean;
  isSupported(): boolean;
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
}

export function createHaptics(target: VibrateCapable | undefined, enabledInitially = true): Haptics {
  let enabled = enabledInitially;
  const isSupported = (): boolean => typeof target?.vibrate === 'function';

  const play = (kind: HapticKind): boolean => {
    if (!enabled || !isSupported()) return false;
    const pattern = hapticPatterns[kind];
    try {
      return target!.vibrate!(typeof pattern === 'number' ? pattern : [...pattern]);
    } catch {
      return false; // algunos navegadores tiran si no hubo gesto del usuario
    }
  };

  return {
    play,
    isSupported,
    isEnabled: () => enabled,
    setEnabled: (value: boolean) => {
      enabled = value;
    },
  };
}
