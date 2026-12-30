import { h } from '../dom';
import type { HudComponent, HudContext } from './context';

/** Hasta dónde se corre la perilla, en fracción del radio del aro. */
const reach = 0.66;
const deadZone = 0.12;
/** Llegar al borde y volver un poco no cuenta como otro tope. */
const edgeOn = 0.97;
const edgeOff = 0.86;

/**
 * Joystick de la cámara, flotante: el aro aparece donde apoya el pulgar, así no hay que mirarlo
 * para acertarle. La perilla es una escarapela, vuelve al centro al soltar y al llegar al borde
 * se siente un tope. Se puede sacar desde Ajustes: arrastrar el mapa anda siempre.
 */
export function createJoystick(ctx: HudContext): HudComponent {
  const knob = h('div', { class: 'joystick__knob' });
  const base = h('div', { class: 'joystick__base' }, [knob]);
  const el = h('section', { class: 'hud__joystick joystick', role: 'application', 'aria-label': 'Joystick para mover la cámara' }, [base]);
  let activePointer: number | null = null;
  /** Centro del aro mientras se usa, y su radio. */
  let origin = { x: 0, y: 0, radius: 1 };
  let atEdge = false;

  const move = (event: PointerEvent): void => {
    const max = origin.radius * reach;
    let dx = event.clientX - origin.x;
    let dy = event.clientY - origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance > max) {
      dx = (dx / distance) * max;
      dy = (dy / distance) * max;
    }
    knob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
    const magnitude = Math.min(1, distance / max);
    if (!atEdge && magnitude >= edgeOn) ctx.actions.feel('tick');
    atEdge = magnitude >= (atEdge ? edgeOff : edgeOn);
    ctx.actions.setJoystick(magnitude < deadZone ? 0 : dx / max, magnitude < deadZone ? 0 : dy / max);
  };

  const release = (event: PointerEvent): void => {
    if (event.pointerId !== activePointer) return;
    activePointer = null;
    atEdge = false;
    el.classList.remove('is-active');
    knob.style.transform = '';
    base.style.transform = '';
    ctx.actions.setJoystick(0, 0);
  };

  el.addEventListener('pointerdown', (event) => {
    if (activePointer !== null) return;
    activePointer = event.pointerId;
    el.setPointerCapture(event.pointerId);
    el.classList.add('is-active');
    const zone = el.getBoundingClientRect();
    base.style.transform = '';
    const rest = base.getBoundingClientRect();
    const radius = rest.width / 2;
    // El aro va al dedo sin salirse de su zona.
    const x = Math.min(zone.right - radius * 0.7, Math.max(zone.left + radius * 0.7, event.clientX));
    const y = Math.min(zone.bottom - radius * 0.7, Math.max(zone.top + radius * 0.7, event.clientY));
    base.style.transform = `translate(${Math.round(x - rest.left - radius)}px, ${Math.round(y - rest.top - radius)}px)`;
    origin = { x, y, radius };
    ctx.actions.feel('press');
    move(event);
  });
  el.addEventListener('pointermove', (event) => event.pointerId === activePointer && move(event));
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  return { el, destroy: () => ctx.actions.setJoystick(0, 0) };
}
