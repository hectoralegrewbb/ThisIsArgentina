import { attachRipple, h, replayClass } from '../dom';
import type { HudComponent, HudContext } from './context';

/** Botones de acción: producir unidad básica y centrar cámara en la base. */
export function createActionPad(ctx: HudContext): HudComponent {
  const unit = ctx.faction.units.melee;

  const action = (icon: string, label: string, key: string, onPress: () => boolean | void, modifier = '', cost?: number): HTMLButtonElement => {
    const button = h('button', { class: `action ${modifier}`, type: 'button', 'aria-label': cost ? `${label}, ${cost} de oro` : label, title: `${label} (${key})` }, [
      h('span', { class: 'action__icon', 'aria-hidden': 'true', text: icon }),
      h('span', { class: 'action__label', text: label }),
      ...(cost ? [h('span', { class: 'action__cost', 'aria-hidden': 'true', text: `🪙${cost}` })] : []),
      h('kbd', { class: 'action__key', 'aria-hidden': 'true', text: key }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => replayClass(button, onPress() === false ? 'is-denied' : 'is-pressed'));
    return button;
  };

  const produce = action('✊', unit.name, 'P', () => ctx.actions.produceBasicUnit(), 'action--primary', unit.cost);
  const center = action('⌖', 'Centrar', 'Espacio', () => ctx.actions.centerCamera());
  const el = h('section', { class: 'hud__actions actionPad', 'aria-label': 'Acciones' }, [produce, center]);

  const unsub = ctx.store.select(
    (s) => s.gold >= unit.cost,
    (affordable) => produce.classList.toggle('is-unaffordable', !affordable),
  );
  produce.classList.toggle('is-unaffordable', ctx.store.getState().gold < unit.cost);
  return { el, destroy: unsub };
}
