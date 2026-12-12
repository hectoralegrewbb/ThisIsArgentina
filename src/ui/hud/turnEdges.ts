import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Girar el mundo con el pulgar: una pestaña grande pegada a cada lateral de la pantalla,
 * a media altura del hueco libre entre la barra de arriba y el dock (teclas Z y X).
 * Siguen a la vista con el panel oculto, porque girar es justo lo que se hace mirando el mapa.
 */
export function createTurnEdges(ctx: HudContext): HudComponent {
  const edge = (direction: 1 | -1): HTMLButtonElement => {
    const side = direction === 1 ? 'right' : 'left';
    const button = h('button', {
      class: `turnEdge turnEdge--${side}`,
      type: 'button',
      'aria-label': direction === 1 ? 'Girar el mapa a la derecha (X)' : 'Girar el mapa a la izquierda (Z)',
      title: direction === 1 ? 'Girar a la derecha · X' : 'Girar a la izquierda · Z',
    }, [
      h('span', { class: 'turnEdge__face', 'aria-hidden': 'true' }, [
        pixelIcon(direction === 1 ? 'turnRight' : 'turnLeft'),
        h('span', { class: 'turnEdge__key', text: direction === 1 ? 'X' : 'Z' }),
      ]),
    ]) as HTMLButtonElement;
    attachRipple(button);
    button.addEventListener('click', () => {
      replayClass(button, 'is-pressed');
      ctx.actions.turnView(direction);
    });
    return button;
  };
  const el = h('div', { class: 'hud__turns turnEdges' }, [edge(-1), edge(1)]);
  return { el, destroy: () => undefined };
}
