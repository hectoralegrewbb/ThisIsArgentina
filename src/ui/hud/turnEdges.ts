import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Girar el mundo con el pulgar: una pestaña pegada a cada lateral, a media altura del hueco libre
 * (teclas Z y X). En el celular es fina y deja ver la plaza, con el mismo lugar para tocar: ahí
 * también se gira con dos dedos. Siguen a la vista con el panel oculto, porque girar es justo lo
 * que se hace mirando el mapa.
 */
export function createTurnEdges(ctx: HudContext): HudComponent {
  const edge = (direction: 1 | -1): HTMLButtonElement => {
    const side = direction === 1 ? 'right' : 'left';
    const button = h('button', {
      class: `turnEdge turnEdge--${side}`,
      type: 'button',
      'aria-label': direction === 1 ? 'Girar el mapa a la derecha (X)' : 'Girar el mapa a la izquierda (Z)',
      'data-tip-title': direction === 1 ? 'Girar a la derecha (X)' : 'Girar a la izquierda (Z)',
      'data-tip': 'Da un cuarto de vuelta a la plaza. En el celular, también girando dos dedos sobre el mapa.',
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
