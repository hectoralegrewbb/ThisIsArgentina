/** Breakpoints del GDD §8: 360 · 768 · 1024 · 1440. */
export type Breakpoint = 'xs' | 'md' | 'lg' | 'xl';
export type InputMode = 'touch' | 'pointer';

export const breakpoints = { md: 768, lg: 1024, xl: 1440 } as const;

export function getBreakpoint(width: number): Breakpoint {
  if (width >= breakpoints.xl) return 'xl';
  if (width >= breakpoints.lg) return 'lg';
  if (width >= breakpoints.md) return 'md';
  return 'xs';
}

/** Touch si el puntero principal es grueso (dedo) o si no hay hover. */
export function getInputMode(matches: (query: string) => boolean): InputMode {
  return matches('(pointer: coarse)') || !matches('(hover: hover)') ? 'touch' : 'pointer';
}

/** Tamaño mínimo táctil (WCAG 2.5.5 / Apple HIG). */
export const minTouchTarget = 44;

/**
 * Cómo se reparte el HUD de la partida: `tall` y `wide` son para jugar con los pulgares (celular o
 * tablet, parados o acostados) y `desk` es el de PC, con todo abajo en una franja.
 */
export type HudLayout = 'tall' | 'wide' | 'desk';

export function getHudLayout(width: number, height: number, input: InputMode): HudLayout {
  if (input === 'pointer' && width >= breakpoints.lg && height >= 560) return 'desk';
  return width > height ? 'wide' : 'tall';
}
