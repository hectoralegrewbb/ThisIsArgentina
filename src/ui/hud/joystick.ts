import { h } from '../dom';
import type { HudComponent, HudContext } from './context';

/** Joystick virtual: mueve la cámara. Vuelve al centro con resorte al soltar. */
export function createJoystick(ctx: HudContext): HudComponent {
  const knob = h('div', { class: 'joystick__knob' });
  const base = h('div', { class: 'joystick__base' }, [knob]);
  const el = h('section', { class: 'hud__joystick joystick', role: 'application', 'aria-label': 'Joystick para mover la cámara' }, [base]);
  let activePointer: number | null = null;

  const move = (event: PointerEvent): void => {
    const rect = base.getBoundingClientRect();
    const radius = rect.width / 2;
    let dx = event.clientX - (rect.left + radius);
    let dy = event.clientY - (rect.top + radius);
    const distance = Math.hypot(dx, dy);
    const max = radius * 0.62;
    if (distance > max) {
      dx = (dx / distance) * max;
      dy = (dy / distance) * max;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const deadZone = 0.12;
    const nx = dx / max;
    const ny = dy / max;
    const magnitude = Math.hypot(nx, ny);
    ctx.actions.setJoystick(magnitude < deadZone ? 0 : nx, magnitude < deadZone ? 0 : ny);
  };

  const release = (event: PointerEvent): void => {
    if (event.pointerId !== activePointer) return;
    activePointer = null;
    el.classList.remove('is-active');
    knob.style.transform = '';
    ctx.actions.setJoystick(0, 0);
  };

  base.addEventListener('pointerdown', (event) => {
    if (activePointer !== null) return;
    activePointer = event.pointerId;
    base.setPointerCapture(event.pointerId);
    el.classList.add('is-active');
    ctx.actions.tapFeedback();
    move(event);
  });
  base.addEventListener('pointermove', (event) => event.pointerId === activePointer && move(event));
  base.addEventListener('pointerup', release);
  base.addEventListener('pointercancel', release);

  return { el, destroy: () => ctx.actions.setJoystick(0, 0) };
}
