import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Solo táctil: "Área" arma la caja de selección para el próximo arrastre con un dedo,
 * así elegir varias tropas no depende de mantener apretado. Vive en la fila de la pestaña
 * de ocultar, a la izquierda, sobre el mapa.
 */
export function createAreaToggle(ctx: HudContext): HudComponent {
  const label = h('span', { class: 'areaToggle__label', text: 'Área' });
  const el = h('button', { class: 'hud__area areaToggle', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Elegir tropas con un área' }, [pixelIcon('area'), label]);
  attachRipple(el);
  el.addEventListener('click', () => {
    ctx.actions.toggleAreaSelect();
    replayClass(el, 'is-pressed');
  });
  const unsub = ctx.store.select(
    (s) => s.areaSelect,
    (armed) => {
      el.setAttribute('aria-pressed', String(armed));
      label.textContent = armed ? 'Arrastrá' : 'Área';
      if (armed) ctx.actions.notify('Arrastrá un dedo sobre el mapa para encerrar tropas');
    },
  );
  return { el, destroy: unsub };
}
