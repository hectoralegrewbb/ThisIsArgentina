/** Rectángulo en pantalla. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Los bloques fijos del HUD: lo que un globo o un aviso no tiene que pisar. */
export const hudBlocks = '.hud__top, .hud__match, .hud__goal, .hud__minimap, .hud__dock, .hud__unit, .hud__orders, .hud__pad, .hud__joystick, .placementBar';

/**
 * Dónde queda parado un elemento, sin contar la animación con la que está entrando: si se midiera
 * a mitad de camino, lo que se acomoda a su alrededor quedaría mal ubicado para siempre.
 */
function restingBox(el: HTMLElement): Box {
  let left = 0;
  let top = 0;
  for (let node: Element | null = el; node instanceof HTMLElement; node = node.offsetParent) {
    left += node.offsetLeft;
    top += node.offsetTop;
  }
  return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
}

/** Rectángulos de lo que se está viendo de un selector (también lo que va fijo a la pantalla). */
export function visibleBoxes(selector: string, root: ParentNode = document): Box[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector))
    .filter((el) => !el.hidden && el.getClientRects().length > 0)
    .map(restingBox)
    .filter((box) => box.right > box.left && box.bottom > box.top);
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
