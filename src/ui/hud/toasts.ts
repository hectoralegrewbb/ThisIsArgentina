import { fontSafe } from '../../core/fontSafe';
import { troopDef, troopKinds, unlockLevel } from '../../units/troops';
import { isFoeOfPlayer } from '../../world/teamTint';
import { abilityIcon } from '../abilityIcons';
import { h } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { troopSprite } from '../sprites';
import type { HudComponent, HudContext } from './context';
import { NewsDesk, type News } from './newsDesk';
import { placeToasts, toastNeighbors } from './toastPlacement';

type Tone = 'good' | 'bad' | 'denied' | 'notice' | 'ability';

/** Qué tan urgente es cada tono: una noticia mala tapa a una buena, y un "no se puede" no tapa a ninguna. */
const urgency: Record<Tone, number> = { bad: 3, good: 2, ability: 2, denied: 1, notice: 1 };
const icons: Record<Tone, PixelIcon> = { good: 'flag', bad: 'siren', denied: 'lock', notice: 'info', ability: 'burst' };
const leaveMs = 180;

/** Lo que hace falta para leerlo de reojo: más largo, más tiempo. */
const readingMs = (text: string): number => Math.min(4200, Math.max(1500, 900 + text.length * 40));

/**
 * Avisos como placa de noticiero: una sola tira de lado a lado, con su color y su ícono, que entra
 * por pasos y se va sola. Nunca se apilan: esperan turno en la mesa de noticias (`newsDesk.ts`).
 * Subir de nivel es otra cosa y tiene lo suyo: se despliega la bandera.
 */
export function createToasts(ctx: HudContext): HudComponent {
  const el = h('div', { class: 'hud__toasts toasts', 'aria-live': 'assertive' });
  let current: HTMLElement | null = null;

  // El HUD de arriba puede aparecer o crecer después del aviso (barra de partida, pancarta):
  // si algo de arriba cambia de tamaño mientras hay avisos, la tira se vuelve a ubicar.
  const watched = new WeakSet<Element>();
  const resizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => el.children.length > 0 && placeToasts(el));
  const keepPlaced = (): void => {
    placeToasts(el);
    document.querySelectorAll(toastNeighbors).forEach((blocker) => {
      if (watched.has(blocker)) return;
      watched.add(blocker);
      resizes?.observe(blocker);
    });
  };

  const leave = (toast: HTMLElement): void => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), leaveMs);
  };

  const desk = new NewsDesk<Tone>({
    air: (news) => {
      if (current) current.remove();
      current = h('div', { class: `toast toast--${news.tone}` }, [h('span', { class: 'toast__icon', 'aria-hidden': 'true' }, [pixelIcon(news.icon ?? icons[news.tone])]), h('span', { class: 'toast__text', text: fontSafe(news.text) })]);
      el.append(current);
      keepPlaced();
    },
    clear: () => {
      if (current) leave(current);
      current = null;
    },
  });

  const report = (tone: Tone, text: string, icon?: PixelIcon): void => {
    // Detrás del menú de inicio, de la historia o del final no se avisa nada: no se vería y ensucia.
    if (ctx.store.getState().match.phase !== 'playing') return;
    const news: News<Tone> = { tone, text, lifeMs: readingMs(text), priority: urgency[tone], icon };
    desk.report(news);
  };

  /** La bandera del nivel: qué habilidad se abrió y qué tropa nueva hay. */
  const raiseFlag = (level: number, abilityName: string): void => {
    if (ctx.store.getState().match.phase !== 'playing') return;
    const ability = ctx.faction.abilities.find((candidate) => candidate.name === abilityName);
    const opened = troopKinds.filter((kind) => unlockLevel[kind] === level);
    const flag = h('div', { class: 'toast--level levelFlag' }, [
      h('span', { class: 'levelFlag__eyebrow', text: `¡Nivel ${level}!` }),
      h('span', { class: 'levelFlag__prize' }, [
        ...(ability ? [h('span', { class: 'levelFlag__icon', 'aria-hidden': 'true' }, [pixelIcon(abilityIcon(ability.id))])] : []),
        h('strong', { class: 'levelFlag__title', text: abilityName }),
      ]),
      ...(opened.length
        ? [
            h('span', { class: 'levelFlag__troops' }, [
              ...opened.map((kind) => h('span', { class: 'levelFlag__troop', 'aria-hidden': 'true' }, [troopSprite(ctx.faction.id, kind)])),
              h('span', { class: 'levelFlag__extra', text: `Nueva tropa: ${opened.map((kind) => troopDef(ctx.faction, kind).name).join(' y ')}` }),
            ]),
          ]
        : []),
    ]);
    el.prepend(flag);
    keepPlaced();
    window.setTimeout(() => leave(flag), opened.length ? 3600 : 2800);
  };

  const unsubs = [
    ctx.store.select((s) => s.match.phase, (phase) => {
      if (phase === 'playing') return;
      desk.close();
      current = null;
      el.replaceChildren();
    }),
    ctx.events.on('levelUp', ({ level, abilityName }) => raiseFlag(level, abilityName)),
    ctx.events.on('abilityCast', ({ slot }) => {
      const ability = ctx.faction.abilities[slot];
      if (ability) report('ability', `¡${ability.name}!`, abilityIcon(ability.id));
    }),
    ctx.events.on('denied', ({ reason }) => report('denied', reason, reason.includes('Influencia') ? 'influence' : undefined)),
    ctx.events.on('notice', ({ text }) => report('notice', text)),
    ctx.events.on('alert', ({ text, tone }) => report(tone, text)),
    ctx.events.on('pointChanged', ({ name, team, previous }) => {
      if (team === 'player') report('good', `Tomaste ${name}`);
      else if (team && !isFoeOfPlayer(team)) report('good', `Tu aliado tomó ${name}`);
      else if (team) report('bad', `El rival tomó ${name}`, 'flag');
      else if (previous === 'player') report('bad', `Perdiste ${name}`, 'flag');
    }),
  ];

  return {
    el,
    destroy: () => {
      desk.close();
      resizes?.disconnect();
      unsubs.forEach((unsub) => unsub());
    },
  };
}
