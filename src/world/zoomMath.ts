/**
 * Matemática de zoom de la cámara, sin Phaser para poder testearla.
 *
 * Zooms "enteros" para el pixel art: cada píxel del arte (3 unidades de mundo)
 * cae en 1, 2, 3 ... 8 píxeles de pantalla, sin píxeles deformes.
 */
export const zoomLevels = [1 / 3, 2 / 3, 1, 4 / 3, 5 / 3, 2, 7 / 3, 8 / 3];
export const minZoom = zoomLevels[0];
export const maxZoom = zoomLevels[zoomLevels.length - 1];

/** Cuánto hay que pellizcar (5%) para que el zoom avance un nivel al soltar. */
const pinchIntent = 0.05;

export const clampZoom = (zoom: number): number => Math.min(maxZoom, Math.max(minZoom, zoom));

export const nearestZoomLevel = (zoom: number): number =>
  zoomLevels.reduce((best, level) => (Math.abs(level - zoom) < Math.abs(best - zoom) ? level : best), zoomLevels[0]);

/**
 * Nivel al soltar un pinch: el más cercano, pero si el gesto fue claro y ese
 * nivel lo devolvería al de arranque, avanza uno en la dirección del gesto.
 */
export const settleZoomAfterPinch = (startZoom: number, endZoom: number): number => {
  const start = nearestZoomLevel(startZoom);
  const nearest = nearestZoomLevel(endZoom);
  const ratio = endZoom / startZoom;
  const index = zoomLevels.indexOf(start);
  if (ratio > 1 + pinchIntent && nearest <= start) return zoomLevels[Math.min(index + 1, zoomLevels.length - 1)];
  if (ratio < 1 - pinchIntent && nearest >= start) return zoomLevels[Math.max(index - 1, 0)];
  return nearest;
};

/** Punto de mundo bajo una coordenada de pantalla (un eje; la cámara hace zoom desde su centro). */
export const worldAt = (scroll: number, screen: number, size: number, zoom: number): number =>
  scroll + size / 2 + (screen - size / 2) / zoom;

/** Scroll que deja un punto de mundo bajo una coordenada de pantalla (un eje). */
export const scrollToKeep = (world: number, screen: number, size: number, zoom: number): number =>
  world - size / 2 - (screen - size / 2) / zoom;
