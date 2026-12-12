import { h } from '../dom';
import type { HudComponent, HudContext } from './context';

/** Avisos: banner grande de nivel, chip de habilidad lanzada y aviso corto cuando algo no se puede. */
export function createToasts(ctx: HudContext): HudComponent {
  const el = h('div', { class: 'hud__toasts toasts', 'aria-live': 'assertive' });

  const show = (className: string, children: Array<Node | string>, lifeMs: number): void => {
    const toast = h('div', { class: `toast ${className}` }, children);
    el.append(toast);
    while (el.children.length > 3) el.firstElementChild?.remove();
    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, lifeMs);
  };

  const unsubs = [
    ctx.events.on('levelUp', ({ level, abilityName }) =>
      show(
        'toast--level',
        [
          h('span', { class: 'toast__sun', 'aria-hidden': 'true' }),
          h('span', { class: 'toast__eyebrow', text: `¡Nivel ${level}!` }),
          h('strong', { class: 'toast__title', text: `${abilityName} desbloqueada` }),
        ],
        2800,
      ),
    ),
    ctx.events.on('abilityCast', ({ slot }) =>
      show('toast--ability', [h('strong', { text: ctx.faction.abilities[slot]?.name ?? '' })], 1300),
    ),
    ctx.events.on('denied', ({ reason }) => show('toast--denied', [reason], 1600)),
    ctx.events.on('notice', ({ text }) => show('toast--notice', [text], 1500)),
  ];

  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}
