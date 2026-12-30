import { h } from '../dom';
import type { HudComponent } from './context';

const hoverDelayMs = 380;
/** Con el dedo hay que mantener: lo mismo que tarda la caja de selección en armarse. */
const holdDelayMs = 420;
/** Moverse más que esto ya no es mantener apretado. */
const holdSlop = 12;

/**
 * Ayuda de cualquier elemento con `data-tip` (y opcional `data-tip-title`), en un papelito arriba
 * suyo. Con mouse sale al quedarse encima; con el dedo, al mantener apretado: se lee, se suelta y
 * el botón no se dispara. `onHold` avisa que se abrió (para que se sienta).
 */
export function createTooltip(scope: HTMLElement, onHold: () => void = () => undefined): HudComponent {
  const title = h('strong', { class: 'tooltip__title', text: '' });
  const body = h('span', { class: 'tooltip__body', text: '' });
  const el = h('div', { class: 'tooltip', role: 'tooltip', hidden: true }, [title, body]);
  let timer = 0;
  let current: HTMLElement | null = null;
  let press: { id: number; x: number; y: number } | null = null;
  let swallowClick = false;
  /** El que se acaba de apretar con el mouse: ya se sabe qué es, y su ayuda taparía lo que abrió. */
  let muted: HTMLElement | null = null;

  const hide = (): void => {
    window.clearTimeout(timer);
    current = null;
    el.hidden = true;
  };

  const onLeave = (): void => {
    muted = null;
    hide();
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

  const tipUnder = (event: Event): HTMLElement | null => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null;
    return target && scope.contains(target) ? target : null;
  };

  const onOver = (event: PointerEvent): void => {
    // En un celular el "mouse" que inventa el navegador después de cada toque dejaría la ayuda colgada.
    if (event.pointerType === 'touch' || document.body.dataset.input === 'touch') return;
    const target = tipUnder(event);
    if (target !== muted) muted = null;
    if (target === current) return;
    hide();
    if (!target || muted) return;
    current = target;
    timer = window.setTimeout(() => current === target && place(target), hoverDelayMs);
  };

  const onDown = (event: PointerEvent): void => {
    hide();
    swallowClick = false;
    const target = tipUnder(event);
    muted = event.pointerType === 'touch' ? null : target;
    if (event.pointerType !== 'touch' || !target) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    timer = window.setTimeout(() => {
      place(target);
      swallowClick = true;
      onHold();
    }, holdDelayMs);
  };
  const onMove = (event: PointerEvent): void => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > holdSlop) onUp(event);
  };
  const onUp = (event: PointerEvent): void => {
    if (press?.id !== event.pointerId) return;
    press = null;
    hide();
  };
  /** Se leyó la ayuda: soltar no aprieta el botón. */
  const onClick = (event: Event): void => {
    if (!swallowClick) return;
    swallowClick = false;
    event.stopPropagation();
    event.preventDefault();
  };
  /** Mantener apretado no abre el menú del navegador encima del juego. */
  const onMenu = (event: Event): void => event.preventDefault();

  const listeners: Array<[EventTarget, string, EventListener, boolean?]> = [
    [scope, 'pointerover', onOver as EventListener],
    [scope, 'pointerleave', onLeave],
    [scope, 'pointerdown', onDown as EventListener],
    [window, 'pointermove', onMove as EventListener],
    [window, 'pointerup', onUp as EventListener],
    [window, 'pointercancel', onUp as EventListener],
    [scope, 'click', onClick, true],
    [scope, 'contextmenu', onMenu],
    [window, 'keydown', hide],
  ];
  listeners.forEach(([target, type, listener, capture]) => target.addEventListener(type, listener, capture));
  return {
    el,
    destroy: () => {
      hide();
      listeners.forEach(([target, type, listener, capture]) => target.removeEventListener(type, listener, capture));
    },
  };
}
