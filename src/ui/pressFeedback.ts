import type { GameActions } from '../core/actions';

/**
 * El botón se siente al bajar, no recién al soltar: un golpecito corto en cuanto lo toca el dedo.
 * Lo que hace el botón vibra después, con su propio patrón. Vale para el HUD y para los menús.
 */
export function bindPressFeedback(root: HTMLElement, actions: GameActions): () => void {
  const onDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button, summary');
    if (button && !button.disabled) actions.feel('press');
  };
  root.addEventListener('pointerdown', onDown);
  return () => root.removeEventListener('pointerdown', onDown);
}
