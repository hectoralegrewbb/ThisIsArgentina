import { levelProgress, maxLevel, requiredStrategicPoints } from '../../core/progression';
import { animateNumber, attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/** Barra superior: influencia, puntos, población, anillo de nivel y ajustes rápidos. */
export function createResourceBar(ctx: HudContext): HudComponent {
  const points = h('span', { class: 'resource__value', text: '0/0' });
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
    resource('influence', 'Influencia', influence, 'influence'),
    resource('flag', 'Puntos estratégicos', points, 'points'),
    resource('population', 'Población', population, 'population'),
    h('div', { class: 'levelBox' }, [levelRing, levelHint]),
    hapticsButton,
  ]);

  const render = (): void => {
    const state = ctx.store.getState();
    population.textContent = `${state.population}/${state.populationCap}`;
    points.textContent = `${state.controlledPoints}/${state.minimap.points.length || 4}`;
    const progress = levelProgress(state.influenceTotal, state.level);
    levelRing.style.setProperty('--progress', String(progress.ratio));
    levelNumber.textContent = String(progress.level);
    levelRing.setAttribute('aria-label', `Nivel de facción ${progress.level} de ${maxLevel}`);
    const needsPoints = progress.nextThreshold !== null && state.influenceTotal >= progress.nextThreshold && state.controlledPoints < requiredStrategicPoints;
    levelHint.textContent = progress.nextThreshold === null ? 'Nivel máximo' : needsPoints ? `Tomá ${requiredStrategicPoints} puntos` : `${state.influenceTotal}/${progress.nextThreshold}`;
    levelRing.classList.toggle('is-waiting', needsPoints);
    hapticsButton.setAttribute('aria-pressed', String(state.preferences.haptics));
  };

  const unsubs = [
    ctx.store.select(
      (s) => s.influence,
      (value, prev) => {
        animateNumber(influence, prev, value);
        replayClass(influence.parentElement!, value > prev ? 'is-gain' : 'is-spend');
      },
    ),
    ctx.store.select(
      (s) => s.controlledPoints,
      () => replayClass(points.parentElement!, 'is-gain'),
    ),
    ctx.store.select((s) => s.level, () => replayClass(levelRing, 'is-levelUp')),
    ctx.store.subscribe(render),
  ];
  influence.textContent = String(ctx.store.getState().influence);
  render();

  return { el, destroy: () => unsubs.forEach((unsub) => unsub()) };
}
