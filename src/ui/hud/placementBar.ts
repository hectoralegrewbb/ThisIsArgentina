import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { buildingSprite } from '../sprites';
import type { HudComponent, HudContext } from './context';

/**
 * Modo construcción: una valla de obra con lo que hay que hacer o por qué un lugar no sirve. En
 * táctil ocupa el lugar de la botonera, con "Colocar aquí" y "Cancelar" grandes bajo el pulgar.
 */
export function createPlacementBar(ctx: HudContext): HudComponent {
  const art = h('span', { class: 'placementBar__art', 'aria-hidden': 'true' });
  const text = h('span', { class: 'placementBar__text', text: '' });
  const confirm = h('button', { class: 'placementBar__confirm plate', type: 'button' }, [pixelIcon('check'), h('span', { text: 'Colocar aquí' })]);
  const cancel = h('button', { class: 'placementBar__cancel plate', type: 'button', 'aria-label': 'Cancelar construcción (Esc)' }, [pixelIcon('close'), h('span', { text: 'Cancelar' })]);
  [confirm, cancel].forEach((button) => attachRipple(button));
  confirm.addEventListener('click', () => {
    replayClass(confirm, 'is-pressed');
    ctx.actions.requestPlacementConfirm();
  });
  cancel.addEventListener('click', () => ctx.actions.cancelPlacement());
  const el = h('section', { class: 'placementBar', role: 'status', 'aria-live': 'polite', hidden: true }, [
    art,
    text,
    confirm,
    cancel,
  ]);

  const unsub = ctx.store.select(
    (s) => s.placing,
    (placing, previous) => {
      el.hidden = !placing;
      document.body.dataset.placing = String(Boolean(placing));
      if (!placing) return;
      if (!previous) replayClass(el, 'is-entering');
      if (placing.buildingId !== previous?.buildingId) art.replaceChildren(buildingSprite(ctx.faction.id, placing.buildingId) ?? pixelIcon('build'));
      const touch = document.body.dataset.input === 'touch';
      el.dataset.state = !placing.hasSpot ? 'idle' : placing.valid ? 'ok' : 'bad';
      text.textContent = !placing.hasSpot
        ? touch
          ? 'Tocá dónde levantarlo, cerca de tu base'
          : 'Elegí dónde levantarlo, cerca de tu base · clic derecho cancela'
        : placing.valid
          ? touch
            ? 'Buen lugar. Tocá de nuevo o "Colocar aquí"'
            : 'Buen lugar: clic para construir'
          : (placing.problem ?? 'Ahí no se puede');
      const canConfirm = touch && placing.hasSpot && placing.valid;
      confirm.hidden = !canConfirm;
      el.classList.toggle('has-spot', canConfirm);
    },
  );

  return {
    el,
    destroy: () => {
      unsub();
      delete document.body.dataset.placing;
    },
  };
}
