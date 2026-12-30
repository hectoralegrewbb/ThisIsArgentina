/** Rectángulo en pantalla. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Los bloques fijos del HUD: lo que un globo o un aviso no tiene que pisar. */
export const hudBlocks = '.hud__top, .hud__match, .hud__goal, .hud__minimap, .hud__dock, .hud__unit, .hud__orders, .hud__pad, .hud__joystick, .placementBar';

/** Rectángulos de lo que se está viendo de un selector. */
export function visibleBoxes(selector: string, root: ParentNode = document): Box[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector))
    .filter((el) => !el.hidden && el.offsetParent !== null)
    .map((el) => el.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);
}

export interface Lane {
  top: number;
  bottom: number;
}

/** Dónde termina lo que está en la esquina de abajo a la izquierda (el joystick o, con la zurda, la botonera). */
export const cornerRight = (blocks: readonly Box[], viewport: { width: number; height: number }): number =>
  blocks.filter((box) => box.left < viewport.width * 0.1 && box.right < viewport.width / 2 && (box.top + box.bottom) / 2 > viewport.height / 2).reduce((right, box) => Math.max(right, box.right), 0);

/**
 * El hueco libre en una columna: debajo de lo de arriba y encima de lo de abajo. Cada bloque cuenta
 * para la mitad de pantalla en la que está su centro.
 */
export function freeLane(blocks: readonly Box[], column: Pick<Box, 'left' | 'right'>, viewportHeight: number, margin = 6): Lane {
  const lane: Lane = { top: margin, bottom: viewportHeight - margin };
  for (const box of blocks) {
    if (box.left >= column.right || box.right <= column.left) continue;
    if ((box.top + box.bottom) / 2 < viewportHeight / 2) lane.top = Math.max(lane.top, box.bottom + margin);
    else lane.bottom = Math.min(lane.bottom, box.top - margin);
  }
  return lane;
}
