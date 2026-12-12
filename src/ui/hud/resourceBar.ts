import { levelProgress, maxLevel } from '../../core/progression';
import { animateNumber, attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/** Barra superior: oro, influencia, población, anillo de nivel y ajustes rápidos. */
export function createResourceBar(ctx: HudContext): HudComponent {
  const gold = h('span', { class: 'resource__value', text: '0' });
  const influence = h('span', { class: 'resource__value', text: '0' });
  const population = h('span', { class: 'resource__value', text: '0/0' });
  const levelNumber = h('span', { class: 'levelRing__number', text: '0' });
  const levelRing = h('div', { class: 'levelRing', role: 'img', 'aria-label': 'Nivel de facción 0' }, [levelNumber]);
  const levelHint = h('span', { class: 'levelHint', text: '' });

  const resource = (icon: PixelIcon, label: string, value: HTMLElement, modifier: string): HTMLElement =>
    h('div', { class: `resource resource--${modifier}`, title: label }, [
      h('span', { class: 'resource__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { class: 'srOnly', text: label }),
      value,
    ]);

  const hapticsButton = h('button', { class: 'iconButton', type: 'button', 'aria-pressed': 'true', 'aria-label': 'Vibración' }, [
    pixelIcon('vibrate'),
  ]);
  attachRipple(hapticsButton);
  hapticsButton.addEventListener('click', () => ctx.actions.setHapticsEnabled(!ctx.store.getState().preferences.haptics));

  const factionChip = h('div', { class: 'factionChip' }, [
    h('span', { class: 'factionChip__dot', 'aria-hidden': 'true' }),
    h('span', { class: 'factionChip__name', text: ctx.faction.name }),
  ]);

  const el = h('header', { class: 'hud__top resourceBar', 'aria-label': 'Recursos' }, [
    factionChip,
    resource('gold', 'Oro', gold, 'gold'),
    resource('influence', 'Influencia', influence, 'influence'),
    resource('population', 'Población', population, 'population'),
    h('div', { class: 'levelBox' }, [levelRing, levelHint]),
    hapticsButton,
  ]);

  const render = (): void => {
    const state = ctx.store.getState();
    population.textContent = `${state.population}/${state.populationCap}`;
    const progress = levelProgress(state.influenceTotal, state.controlledPoints);
    levelRing.style.setProperty('--progress', String(progress.ratio));
    levelNumber.textContent = String(progress.level);
    levelRing.setAttribute('aria-label', `Nivel de facción ${progress.level} de ${maxLevel}`);
    levelHint.textContent = progress.nextThreshold === null ? 'Nivel máximo' : `${state.influenceTotal}/${progress.nextThreshold}`;
    hapticsButton.setAttribute('aria-pressed', String(state.preferences.haptics));
  };

  const unsubs = [
    ctx.store.select(
      (s) => s.gold,
      (value, prev) => {
        animateNumber(gold, prev, value);
        replayClass(gold.parentElement!, value > prev ? 'is-gain' : 'is-spend');
      },
    ),
    ctx.store.select(
      (s) => s.influence,
      (value, prev) => {
        animateNumber(influence, prev, value);
        replayClass(influence.parentElement!, 'is-gain');
      },
    ),
    ctx.store.select((s) => s.level, () => replayClass(levelRing, 'is-levelUp')),
    ctx.store.subscribe(render),
  ];
  gold.textContent = String(ctx.store.getState().gold);
  influence.textContent = String(ctx.store.getState().influence);
  render();

  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}
