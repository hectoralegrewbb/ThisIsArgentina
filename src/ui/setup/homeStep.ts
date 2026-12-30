import type { GameActions } from '../../core/actions';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';

export interface HomeStep {
  el: HTMLElement;
  /** El primer botón, para darle foco. */
  primary: HTMLButtonElement;
  render(): void;
}

export interface HomeRoutes {
  story(): void;
  free(): void;
  settings(): void;
  about(): void;
}

/** Botón de la portada con ícono, título y bajada; replayClass le da el "pop" al tocarlo. */
function homeButton(className: string, icon: PixelIcon, title: string, hint: string, onPress: () => void): HTMLButtonElement {
  const button = h('button', { class: `picker__menu ${className} plate`, type: 'button' }, [
    h('span', { class: 'picker__menuIcon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
    h('span', { class: 'picker__menuText' }, [h('strong', { class: 'picker__menuTitle', text: title }), hint ? h('span', { class: 'picker__menuHint', text: hint }) : '']),
  ]);
  attachRipple(button);
  button.addEventListener('click', () => {
    replayClass(button, 'is-pressed');
    onPress();
  });
  return button;
}

/**
 * Portada mínima, cuatro botones en orden: historia, libre, ajustes y acerca de.
 * Los atajos (repetir la última, desafío del día) viven adentro del modo libre.
 */
export function createHomeStep(_actions: GameActions, routes: HomeRoutes): HomeStep {
  const story = homeButton('picker__story', 'book', 'Modo historia', 'Camino a la Rosada', routes.story);
  const free = homeButton('picker__start', 'flag', 'Modo libre', 'Bando, líder, mapa y rival', routes.free);
  const settings = homeButton('picker__settings', 'gear', 'Ajustes', '', routes.settings);
  const about = homeButton('picker__help', 'question', 'Acerca de', '', routes.about);

  const el = h('section', { class: 'picker__step picker__step--home', 'data-step': 'home' }, [
    h('p', { class: 'picker__tagline', text: 'Cinco bandos, una plaza. Tomá la Casa Rosada.' }),
    h('nav', { class: 'picker__menus', 'aria-label': 'Menú principal' }, [story, free, h('div', { class: 'picker__menuRow' }, [settings, about])]),
  ]);

  return { el, primary: story, render: () => undefined };
}
