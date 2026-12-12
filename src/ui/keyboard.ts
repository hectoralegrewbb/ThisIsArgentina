import type { GameActions } from '../core/actions';

/** Atajos de PC: 1-2-3 habilidades, P producir, Espacio centrar, H ocultar HUD. */
export function bindKeyboard(actions: GameActions): () => void {
  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    const pressFeedback = (slot: number): void => {
      document.querySelectorAll<HTMLElement>('.ability')[slot]?.classList.add('is-keyPressed');
      window.setTimeout(() => document.querySelectorAll<HTMLElement>('.ability')[slot]?.classList.remove('is-keyPressed'), 140);
    };
    switch (event.key.toLowerCase()) {
      case '1':
      case '2':
      case '3': {
        const slot = Number(event.key) - 1;
        pressFeedback(slot);
        actions.castAbility(slot);
        break;
      }
      case 'p':
        actions.produceBasicUnit();
        break;
      case ' ':
        event.preventDefault();
        actions.centerCamera();
        break;
      case 'h':
        actions.toggleHud();
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
