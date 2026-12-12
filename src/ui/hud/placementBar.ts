import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/**
 * Barra del modo construcción: dice qué hacer, por qué un lugar no sirve y, en táctil,
 * ofrece "Colocar aquí" para confirmar el lugar marcado. Cancelar siempre a mano.
 */
export function createPlacementBar(ctx: HudContext): HudComponent {
  const text = h('span', { class: 'placementBar__text', text: '' });
  const confirm = h('button', { class: 'placementBar__confirm', type: 'button' }, [pixelIcon('check'), h('span', { text: 'Colocar aquí' })]);
  const cancel = h('button', { class: 'placementBar__cancel', type: 'button', 'aria-label': 'Cancelar construcción (Esc)' }, [pixelIcon('close'), h('span', { text: 'Cancelar' })]);
  [confirm, cancel].forEach((button) => attachRipple(button));
  confirm.addEventListener('click', () => {
    replayClass(confirm, 'is-pressed');
    ctx.actions.requestPlacementConfirm();
  });
  cancel.addEventListener('click', () => ctx.actions.cancelPlacement());
  const el = h('section', { class: 'placementBar', role: 'status', 'aria-live': 'polite', hidden: true }, [
    h('span', { class: 'placementBar__icon', 'aria-hidden': 'true' }, [pixelIcon('build')]),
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
      confirm.hidden = !touch || !placing.hasSpot || !placing.valid;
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
