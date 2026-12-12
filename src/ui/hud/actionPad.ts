import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/** Botones de acción: producir unidad básica, elegir todo el ejército y centrar cámara. */
export function createActionPad(ctx: HudContext): HudComponent {
  const unit = ctx.faction.units.melee;

  const action = (icon: PixelIcon, label: string, key: string, onPress: () => boolean | void, modifier = '', cost?: number): HTMLButtonElement => {
    const button = h('button', { class: `action ${modifier}`, type: 'button', 'data-key': key, 'aria-label': cost ? `${label}, ${cost} de oro` : label, title: `${label} (${key})` }, [
      h('span', { class: 'action__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { class: 'action__label', text: label }),
      ...(cost ? [h('span', { class: 'action__cost', 'aria-hidden': 'true' }, [pixelIcon('gold'), h('span', { text: String(cost) })])] : []),
      h('kbd', { class: 'action__key', 'aria-hidden': 'true', text: key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => replayClass(button, onPress() === false ? 'is-denied' : 'is-pressed'));
    return button;
  };

  const produce = action('produce', unit.name, 'U', () => ctx.actions.produceBasicUnit(), 'action--primary', unit.cost);
  const all = action('all', 'Todos', 'Ctrl+A', () => ctx.actions.selectAllArmy(), 'action--all');
  const center = action('center', 'Centrar', 'Espacio', () => ctx.actions.centerCamera());
  const el = h('section', { class: 'hud__actions actionPad', 'aria-label': 'Acciones' }, [produce, all, center]);

  const unsub = ctx.store.select(
    (s) => s.gold >= unit.cost,
    (affordable) => produce.classList.toggle('is-unaffordable', !affordable),
  );
  produce.classList.toggle('is-unaffordable', ctx.store.getState().gold < unit.cost);
  return { el, destroy: unsub };
}
