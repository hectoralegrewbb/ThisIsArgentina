import type { HapticLevel } from '../core/haptics';
import type { Preferences, TouchSwitch } from '../core/preferences';
import { hapticLevelOf } from '../core/preferences';

/** Textos de lo que se ajusta para jugar en el celular: los usan los ajustes y la pausa. */
export const touchSwitches: ReadonlyArray<{ key: TouchSwitch; label: string; hint: string }> = [
  { key: 'joystick', label: 'Joystick', hint: 'Sin joystick, la cámara se mueve arrastrando el mapa' },
  { key: 'leftHanded', label: 'Mano zurda', hint: 'Los botones a la izquierda y el joystick a la derecha' },
  { key: 'fullscreen', label: 'Pantalla completa', hint: 'Al empezar una partida, sin la barra del navegador' },
];

export const hapticLabels: Record<HapticLevel, string> = { soft: 'Suave', medium: 'Media', strong: 'Fuerte' };

/** Los cuatro topes de la vibración, en el orden en que los recorre el botón de la pausa. */
export const hapticStops: ReadonlyArray<HapticLevel | null> = [null, 'soft', 'medium', 'strong'];

export const hapticStopOf = (preferences: Preferences): HapticLevel | null => (preferences.haptics ? hapticLevelOf(preferences) : null);

export const nextHapticStop = (preferences: Preferences): HapticLevel | null => hapticStops[(hapticStops.indexOf(hapticStopOf(preferences)) + 1) % hapticStops.length];

export const hapticStopLabel = (stop: HapticLevel | null): string => (stop ? hapticLabels[stop] : 'Apagada');
