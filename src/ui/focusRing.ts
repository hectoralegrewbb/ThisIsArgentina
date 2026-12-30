/**
 * Con el dedo, el botón que recibe el foco solo (el primero de cada pantalla) no tiene que quedar
 * recuadrado; con un teclado conectado, sí. Marca en <body> con qué se está manejando.
 */
export function bindFocusRing(win: Window = window): () => void {
  const { body } = win.document;
  const onKey = (): void => {
    body.dataset.keys = 'true';
  };
  const onPointer = (): void => {
    delete body.dataset.keys;
  };
  win.addEventListener('keydown', onKey, true);
  win.addEventListener('pointerdown', onPointer, true);
  return () => {
    win.removeEventListener('keydown', onKey, true);
    win.removeEventListener('pointerdown', onPointer, true);
  };
}
