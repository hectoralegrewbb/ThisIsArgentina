/** Dónde caen los avisos: debajo de lo que ocupa la franja de arriba en su columna, nunca encima. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Lo que puede estar arriba en la columna de los avisos (recursos, barra de partida, objetivo, minimapa, burbuja). */
export const toastBlockers = '.hud__top, .hud__match, .hud__goal, .hud__minimap, .storyBubble';

/**
 * Altura para el borde de arriba de los avisos: debajo del más bajo de los bloques que cruzan su columna
 * y que arrancan en la mitad de arriba de la pantalla. Lo que está más abajo (el dock) no cuenta.
 */
export function toastTop(blockers: Box[], column: Pick<Box, 'left' | 'right'>, minTop: number, viewportHeight: number, gap = 8): number {
  let bottom = minTop - gap;
  for (const box of blockers) {
    const crosses = box.left < column.right && box.right > column.left;
    if (crosses && box.top < viewportHeight * 0.5 && box.bottom > bottom) bottom = box.bottom;
  }
  return Math.round(bottom + gap);
}

/** Mide el HUD y ubica la columna de avisos; se llama antes de mostrar cada uno. */
export function placeToasts(container: HTMLElement, root: ParentNode = document): void {
  const column = container.getBoundingClientRect();
  if (column.width === 0) return;
  const blockers = Array.from(root.querySelectorAll<HTMLElement>(toastBlockers))
    .filter((el) => !el.hidden && el.offsetParent !== null)
    .map((el) => el.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);
  container.style.top = `${toastTop(blockers, column, 12, window.innerHeight)}px`;
}
