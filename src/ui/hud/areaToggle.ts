import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Solo táctil: "Área" arma la caja de selección para el próximo arrastre con un dedo, así elegir
 * varias tropas no depende de mantener apretado. Vive en la botonera del pulgar.
 */
export function createAreaToggle(ctx: HudContext): HudComponent {
  const label = h('span', { class: 'action__label areaToggle__label', text: 'Área' });
  const el = h('button', { class: 'hud__area areaToggle action plate', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Elegir tropas con un área', 'data-tip-title': 'Área', 'data-tip': 'Tocalo y arrastrá un dedo sobre el mapa para encerrar tropas.' }, [
    h('span', { class: 'action__icon', 'aria-hidden': 'true' }, [pixelIcon('area')]),
    label,
  ]);
  attachRipple(el);
  el.addEventListener('click', () => {
    ctx.actions.toggleAreaSelect();
    replayClass(el, 'is-pressed');
  });
  const unsub = ctx.store.select(
    (s) => s.areaSelect,
    (armed) => {
      el.setAttribute('aria-pressed', String(armed));
      if (armed) ctx.actions.notify('Arrastrá un dedo sobre el mapa para encerrar tropas');
    },
  );
  return { el, destroy: unsub };
}
