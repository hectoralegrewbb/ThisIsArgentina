import type { Selection } from '../../core/gameState';
import { roleLabels } from '../../units/types';
import { h, replayClass } from '../dom';
import { findUnitDef, type HudComponent, type HudContext } from './context';

/** Panel de unidad: datos de lo seleccionado o, si no hay nada, la tarjeta de tu facción. */
export function createUnitPanel(ctx: HudContext): HudComponent {
  const body = h('div', { class: 'unitPanel__body' });
  const el = h('section', { class: 'hud__unit unitPanel', 'aria-live': 'polite', 'aria-label': 'Unidad seleccionada' }, [body]);

  const stat = (label: string, value: string | number): HTMLElement =>
    h('div', { class: 'stat' }, [h('span', { class: 'stat__label', text: label }), h('span', { class: 'stat__value', text: String(value) })]);

  const renderFaction = (): void => {
    const touch = document.body.dataset.input === 'touch';
    body.replaceChildren(
      h('div', { class: 'avatar avatar--faction', 'aria-hidden': 'true' }, [h('span', { text: '★' })]),
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: 'Tu facción' }),
        h('h2', { class: 'unitPanel__title', text: ctx.faction.name }),
        h('p', { class: 'unitPanel__hint', text: `${ctx.faction.identity} ${touch ? 'Tocá' : 'Hacé clic en'} una unidad para ver sus datos.` }),
      ]),
    );
  };

  const renderSelection = (selection: Selection): void => {
    const found = findUnitDef(selection.defId);
    if (!found) return renderFaction();
    const { unit, faction } = found;
    const hpBar = h('div', { class: 'hpBar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(selection.hpRatio * 100) }, [
      h('div', { class: 'hpBar__fill' }),
    ]);
    hpBar.style.setProperty('--hp', String(selection.hpRatio));
    const avatar = h('div', { class: 'avatar', 'aria-hidden': 'true' }, [h('span', { text: unit.name.charAt(0) })]);
    avatar.style.setProperty('--avatarColor', faction.palette.primary);
    body.replaceChildren(
      avatar,
      h('div', { class: 'unitPanel__info' }, [
        h('p', { class: 'unitPanel__eyebrow', text: `${faction.name} · ${roleLabels[unit.role]}${selection.team === 'enemy' ? ' · Rival' : ''}` }),
        h('h2', { class: 'unitPanel__title', text: unit.name }),
        hpBar,
        h('div', { class: 'stats' }, [
          stat('HP', Math.round(unit.hp * selection.hpRatio)),
          stat('Daño', unit.dmg),
          stat('Rango', unit.range),
          stat('Vel.', unit.speed),
        ]),
        h('p', { class: 'unitPanel__hint', text: unit.passive }),
      ]),
    );
  };

  const render = (selection: Selection | null): void => {
    if (selection) renderSelection(selection);
    else renderFaction();
    replayClass(el, 'is-swapped');
  };

  const unsub = ctx.store.select((s) => s.selection, render);
  render(ctx.store.getState().selection);
  return { el, destroy: unsub };
}
