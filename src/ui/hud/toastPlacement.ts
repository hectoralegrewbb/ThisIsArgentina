import { visibleBoxes, type Box } from './hudBlocks';

/** Lo que puede estar arriba en la columna de los avisos (recursos, cinchada, pancarta, minimapa y, en PC, la valla de obra). */
export const toastBlockers = '.hud__top, .hud__match, .hud__goal, .hud__minimap, .placementBar';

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

/** Lo que se está leyendo: la ficha de la tropa o del edificio. */
const papers = '.unitPanel__ficha';
/** La tele que sigue a la tropa. */
const screens = '.pip';
/** Todo lo que, si aparece o cambia de tamaño, obliga a reubicar un aviso que ya está al aire. */
export const toastNeighbors = `${toastBlockers}, ${papers}, ${screens}`;

const crossesRow = (box: Box, top: number, height: number): boolean => box.top < top + height && box.bottom > top;

/**
 * Un aviso nunca tapa un papel abierto: si le caería encima (acostado no hay otro hueco), la tira
 * va pegada al borde de arriba de la pantalla.
 */
export const dodgePapers = (top: number, height: number, open: readonly Box[]): number => (open.some((box) => crossesRow(box, top, height)) ? 0 : top);

/** Cuánto se corre el borde derecho de la tira para no pisar la tele. */
export const dodgeScreens = (top: number, height: number, open: readonly Box[], viewportWidth: number, gap = 8): number =>
  open.filter((box) => crossesRow(box, top, height)).reduce((inset, box) => Math.max(inset, Math.round(viewportWidth - box.left + gap)), 0);

/** Mide el HUD y ubica la columna de avisos; se llama antes de mostrar cada uno. */
export function placeToasts(container: HTMLElement, root: ParentNode = document): void {
  container.style.right = '0px';
  const column = container.getBoundingClientRect();
  if (column.width === 0) return;
  const lane = toastTop(visibleBoxes(toastBlockers, root), column, 12, window.innerHeight);
  const top = dodgePapers(lane, column.height, visibleBoxes(papers, root));
  container.style.top = `${top}px`;
  container.style.right = `${dodgeScreens(top, column.height, visibleBoxes(screens, root), window.innerWidth)}px`;
}
