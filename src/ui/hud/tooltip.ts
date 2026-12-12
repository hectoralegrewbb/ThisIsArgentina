import { h } from '../dom';
import type { HudComponent } from './context';

const showDelayMs = 380;

/**
 * Ayuda flotante para mouse: cualquier elemento con data-tip (y opcional data-tip-title)
 * la muestra arriba suyo tras una pausa corta. En táctil no aparece: ahí se explica en pantalla.
 */
export function createTooltip(scope: HTMLElement): HudComponent {
  const title = h('strong', { class: 'tooltip__title', text: '' });
  const body = h('span', { class: 'tooltip__body', text: '' });
  const el = h('div', { class: 'tooltip', role: 'tooltip', hidden: true }, [title, body]);
  let timer = 0;
  let current: HTMLElement | null = null;

  const hide = (): void => {
    window.clearTimeout(timer);
    current = null;
    el.hidden = true;
  };

  const place = (target: HTMLElement): void => {
    title.textContent = target.dataset.tipTitle ?? '';
    title.hidden = !target.dataset.tipTitle;
    body.textContent = target.dataset.tip ?? '';
    el.hidden = false;
    const rect = target.getBoundingClientRect();
    const tip = el.getBoundingClientRect();
    const left = Math.min(window.innerWidth - tip.width - 8, Math.max(8, rect.left + rect.width / 2 - tip.width / 2));
    const above = rect.top - tip.height - 10;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(above >= 8 ? above : rect.bottom + 10)}px`;
  };

  const onOver = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (target === current) return;
    hide();
    if (!target || !scope.contains(target)) return;
    current = target;
    timer = window.setTimeout(() => current === target && place(target), showDelayMs);
  };

  scope.addEventListener('pointerover', onOver);
  scope.addEventListener('pointerleave', hide);
  scope.addEventListener('pointerdown', hide);
  window.addEventListener('keydown', hide);
  return {
    el,
    destroy: () => {
      hide();
      scope.removeEventListener('pointerover', onOver);
      scope.removeEventListener('pointerleave', hide);
      scope.removeEventListener('pointerdown', hide);
      window.removeEventListener('keydown', hide);
    },
  };
}
