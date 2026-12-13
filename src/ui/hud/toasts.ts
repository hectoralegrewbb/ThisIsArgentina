import { isFoeOfPlayer } from '../../world/teamTint';
import { troopDef, troopKinds, unlockLevel } from '../../units/troops';
import { h } from '../dom';
import { fontSafe } from '../../core/fontSafe';
import type { HudComponent, HudContext } from './context';
import { placeToasts } from './toastPlacement';

const replaceEveryMs = 200;

/** Avisos: banner de nivel, habilidad lanzada, alertas de la partida y aviso corto cuando algo no se puede. */
export function createToasts(ctx: HudContext): HudComponent {
  const el = h('div', { class: 'hud__toasts toasts', 'aria-live': 'assertive' });

  // El HUD de arriba puede crecer o aparecer después del aviso (objetivo, barra de partida):
  // mientras haya avisos se vuelve a medir cada tanto para que nunca queden encima.
  let replaceTimer = 0;
  const keepPlaced = (): void => {
    placeToasts(el);
    replaceTimer = el.children.length > 0 ? window.setTimeout(keepPlaced, replaceEveryMs) : 0;
  };

  const show = (className: string, children: Array<Node | string>, lifeMs: number): void => {
    // Detrás del menú de inicio, de la historia o del final no se avisa nada: no se vería y ensucia.
    if (ctx.store.getState().match.phase !== 'playing') return;
    const toast = h('div', { class: `toast ${className}` }, children.map((child) => (typeof child === 'string' ? fontSafe(child) : child)));
    el.append(toast);
    while (el.children.length > 3) el.firstElementChild?.remove();
    window.clearTimeout(replaceTimer);
    keepPlaced();
    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, lifeMs);
  };

  const unsubs = [
    ctx.store.select((s) => s.match.phase, (phase) => phase !== 'playing' && el.replaceChildren()),
    ctx.events.on('levelUp', ({ level, abilityName }) => {
      const opened = troopKinds.filter((kind) => unlockLevel[kind] === level).map((kind) => troopDef(ctx.faction, kind).name);
      show(
        'toast--level',
        [
          h('span', { class: 'toast__sun', 'aria-hidden': 'true' }),
          h('span', { class: 'toast__eyebrow', text: `¡Nivel ${level}!` }),
          h('strong', { class: 'toast__title', text: `${abilityName} desbloqueada` }),
          ...(opened.length ? [h('span', { class: 'toast__extra', text: `Nueva tropa: ${opened.join(' y ')}` })] : []),
        ],
        opened.length ? 3400 : 2800,
      );
    }),
    ctx.events.on('abilityCast', ({ slot }) =>
      show('toast--ability', [h('strong', { text: ctx.faction.abilities[slot]?.name ?? '' })], 1300),
    ),
    ctx.events.on('denied', ({ reason }) => show('toast--denied', [reason], 1600)),
    ctx.events.on('notice', ({ text }) => show('toast--notice', [text], 1500)),
    ctx.events.on('alert', ({ text, tone }) => show(`toast--alert toast--${tone}`, [text], 2400)),
    ctx.events.on('pointChanged', ({ name, team, previous }) => {
      if (team === 'player') show('toast--alert toast--good', [`Tomaste ${name}`], 2000);
      else if (team && !isFoeOfPlayer(team)) show('toast--alert toast--good', [`Tu aliado tomó ${name}`], 2000);
      else if (team) show('toast--alert toast--bad', [`El rival tomó ${name}`], 2200);
      else if (previous === 'player') show('toast--alert toast--bad', [`Perdiste ${name}`], 2000);
    }),
  ];

  return {
    el,
    destroy: () => {
      window.clearTimeout(replaceTimer);
      unsubs.forEach((unsub) => unsub());
    },
  };
}
