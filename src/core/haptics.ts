/**
 * Haptics vía `navigator.vibrate`, con fallback silencioso donde no hay motor (en iPhone se usa
 * `core/iosHaptics.ts`). La vibración acompaña, no molesta: cada momento del juego tiene
 *
 * - su **patrón** (pulsos y pausas en ms; ningún pulso baja de `minPulseMs`, porque muchos motores
 *   de Android ni arrancan con menos);
 * - su **prioridad**: llamar a vibrate() corta lo que esté sonando, así que un toque nunca puede
 *   tapar un "te atacan la base";
 * - su **respiro**: lo que pasa muchas veces por segundo (golpes, topes) no se vuelve un zumbido.
 *
 * La web no deja regular la fuerza del motor, así que "suave" y "fuerte" cambian la duración.
 */
export type HapticLevel = 'soft' | 'medium' | 'strong';

export const hapticLevels: readonly HapticLevel[] = ['soft', 'medium', 'strong'];

/** Cuánto se estira cada pulso según la fuerza elegida. */
const pulseScale: Record<HapticLevel, number> = { soft: 0.6, medium: 1, strong: 1.7 };

/** Menos que esto, el motor de muchos teléfonos no llega a moverse. */
export const minPulseMs = 8;

/** 0: roces y topes · 1: respuestas a lo que hacés · 2: lo que te hacen · 3: momentos que mandan. */
type Priority = 0 | 1 | 2 | 3;

export const hapticPatterns = {
  /** Tope chiquito: borde del joystick, casilla del minimapa, tropa que entra en la caja. */
  tick: [9],
  /** Botón que baja (el resultado vibra después, al soltar). */
  press: [12],
  tap: [14],
  select: [12, 30, 14],
  boxSelect: [10, 24, 10, 24, 16],
  confirm: [14, 36, 22],
  order: [14, 26, 18],
  attack: [26, 20, 36],
  denied: [40, 32, 40],
  ability: [22, 28, 46],
  turn: [12, 28, 26],
  /** Una habilidad terminó de recargar. */
  ready: [10, 46, 24],
  /** Salió una tropa del Centro de Mando. */
  recruit: [16, 34, 16],
  /** Una bandera se está llenando: un paso más. */
  capturing: [11],
  capture: [16, 40, 16, 40, 34],
  /** Se perdió una bandera. */
  lost: [46, 44, 26],
  relic: [12, 30, 12, 30, 26],
  /** Cayó una tropa tuya a la vista. */
  fallen: [20, 26, 10],
  /** Explosión o derrumbe cerca de lo que estás mirando. */
  boom: [38],
  /** Latido: le pegan a tu Centro de Mando. */
  heartbeat: [34, 90, 22],
  levelUp: [30, 50, 30, 50, 80],
  alert: [60, 60, 60],
  victory: [40, 60, 40, 60, 40, 60, 160],
  defeat: [120, 80, 200],
} as const satisfies Record<string, readonly number[]>;

export type HapticKind = keyof typeof hapticPatterns;

/** Prioridad y respiro mínimo entre dos iguales; lo que no está acá es una respuesta común (1, sin respiro). */
const hapticRules: Partial<Record<HapticKind, { priority: Priority; gapMs?: number }>> = {
  tick: { priority: 0, gapMs: 45 },
  press: { priority: 0 },
  tap: { priority: 0 },
  capturing: { priority: 0, gapMs: 180 },
  boom: { priority: 1, gapMs: 260 },
  fallen: { priority: 1, gapMs: 420 },
  lost: { priority: 2 },
  heartbeat: { priority: 2, gapMs: 1100 },
  alert: { priority: 2 },
  levelUp: { priority: 3 },
  victory: { priority: 3 },
  defeat: { priority: 3 },
};

export interface VibrateCapable {
  vibrate?: (pattern: number | number[]) => boolean;
}

export interface Haptics {
  play(kind: HapticKind): boolean;
  isSupported(): boolean;
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
  setLevel(level: HapticLevel): void;
}

export interface HapticOptions {
  level?: HapticLevel;
  /** Reloj en ms (para los tests). */
  now?: () => number;
}

/** El patrón con la fuerza elegida: se estiran los pulsos, nunca las pausas. */
export function scaledPattern(kind: HapticKind, level: HapticLevel): number[] {
  return hapticPatterns[kind].map((ms, i) => (i % 2 ? ms : Math.max(minPulseMs, Math.round(ms * pulseScale[level]))));
}

export function createHaptics(target: VibrateCapable | undefined, enabledInitially = true, options: HapticOptions = {}): Haptics {
  const now = options.now ?? (() => performance.now());
  let enabled = enabledInitially;
  let level: HapticLevel = options.level ?? 'medium';
  let busyUntil = -Infinity;
  let busyPriority: Priority = 0;
  const lastAt = new Map<HapticKind, number>();
  const isSupported = (): boolean => typeof target?.vibrate === 'function';

  const play = (kind: HapticKind): boolean => {
    if (!enabled || !isSupported()) return false;
    const at = now();
    const { priority, gapMs = 0 } = hapticRules[kind] ?? { priority: 1 as Priority };
    if (at - (lastAt.get(kind) ?? -Infinity) < gapMs) return false;
    if (at < busyUntil && priority < busyPriority) return false;
    const pattern = scaledPattern(kind, level);
    try {
      const played = target!.vibrate!(pattern);
      if (!played) return false;
    } catch {
      return false; // algunos navegadores tiran si no hubo gesto del usuario
    }
    lastAt.set(kind, at);
    busyUntil = at + pattern.reduce((sum, ms) => sum + ms, 0);
    busyPriority = priority;
    return true;
  };

  return {
    play,
    isSupported,
    isEnabled: () => enabled,
    setEnabled: (value) => {
      enabled = value;
    },
    setLevel: (value) => {
      level = value;
    },
  };
}
