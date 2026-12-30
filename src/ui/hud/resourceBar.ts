import { levelProgress, maxLevel, pointsForLevel } from '../../core/progression';
import { animateNumber, attachRipple, h, replayClass, setText } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

/** Filas de pixeles del aro de la medalla: el avance sube de a una, nunca a medias. */
const medalRows = 17;

/**
 * Lo que tenés, arriba y sin marco: la medalla del nivel (se llena de abajo hacia arriba),
 * Influencia, banderas y tropas. Los números flotan sobre la plaza con su contorno.
 */
export function createResourceBar(ctx: HudContext): HudComponent {
  const points = h('span', { class: 'resource__value', text: '0/0' });
  const influence = h('span', { class: 'resource__value', text: '0' });
  const population = h('span', { class: 'resource__value', text: '0/0' });
  const levelNumber = h('span', { class: 'levelRing__number', text: '0' });
  const levelRing = h('div', { class: 'levelRing', role: 'img', 'aria-label': 'Nivel de facción 0' }, [h('span', { class: 'levelRing__fill', 'aria-hidden': 'true' }), levelNumber]);
  const levelHint = h('span', { class: 'levelHint', text: '' });

  const resource = (icon: PixelIcon, label: string, short: string, tip: string, value: HTMLElement, modifier: string): HTMLElement =>
    h('div', { class: `resource resource--${modifier}`, 'data-tip-title': label, 'data-tip': tip }, [
      h('span', { class: 'resource__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { class: 'srOnly', text: label }),
      h('span', { class: 'resource__body' }, [h('span', { class: 'resource__label', 'aria-hidden': 'true', text: short }), value]),
    ]);

  const pauseButton = h('button', { class: 'iconButton iconButton--pause plate', type: 'button', 'aria-label': 'Pausa (Esc)', 'data-tip': 'Pausa, controles y vibración (Esc)' }, [pixelIcon('pause')]);
  attachRipple(pauseButton);
  pauseButton.addEventListener('click', () => ctx.actions.togglePause(true));

  const influenceBox = resource('influence', 'Influencia', 'Influencia', 'Se gana con puntos tomados, edificios y bajas rivales. Se gasta en tropas, edificios y mejoras.', influence, 'influence');
  const el = h('header', { class: 'hud__top resourceBar', 'aria-label': 'Recursos' }, [
    h('div', { class: 'levelBox', 'data-tip-title': 'Nivel de facción', 'data-tip': 'Cada nivel desbloquea una habilidad y mejora tus tropas. Pide Influencia ganada y banderas tomadas: 1 para el Nivel 1, 2 para los siguientes.' }, [
      levelRing,
      h('span', { class: 'levelBox__text' }, [h('span', { class: 'factionName', text: ctx.faction.name }), levelHint]),
    ]),
    influenceBox,
    resource('flag', 'Puntos estratégicos', 'Puntos', 'Banderas tomadas. Con 2 se puede subir de nivel.', points, 'points'),
    resource('population', 'Población', 'Tropas', 'Tropas en juego sobre el máximo (las mejoras suben el máximo).', population, 'population'),
    pauseButton,
  ]);

  const render = (): void => {
    const state = ctx.store.getState();
    setText(population, `${state.population}/${state.populationCap}`);
    population.classList.toggle('is-full', state.population >= state.populationCap);
    setText(points, `${state.controlledPoints}/${state.minimap.points.length || 4}`);
    const progress = levelProgress(state.influenceTotal, state.level);
    levelRing.style.setProperty('--progress', (Math.round(progress.ratio * medalRows) / medalRows).toFixed(3));
    setText(levelNumber, String(progress.level));
    levelRing.setAttribute('aria-label', `Nivel de facción ${progress.level} de ${maxLevel}`);
    const nextPoints = pointsForLevel(progress.level + 1);
    const needsPoints = progress.nextThreshold !== null && state.influenceTotal >= progress.nextThreshold && state.controlledPoints < nextPoints;
    setText(
      levelHint,
      progress.nextThreshold === null
        ? 'Nivel máximo'
        : needsPoints
          ? `Nivel ${progress.level + 1}: tomá ${nextPoints === 1 ? 'una bandera' : `${nextPoints} banderas`} (${state.controlledPoints}/${nextPoints})`
          : `Nivel ${progress.level + 1}: ${state.influenceTotal}/${progress.nextThreshold}`,
    );
    levelRing.classList.toggle('is-waiting', needsPoints);
  };

  const unsubs = [
    ctx.store.select(
      (s) => s.influence,
      (value, prev) => {
        animateNumber(influence, prev, value);
        replayClass(influenceBox, value > prev ? 'is-gain' : 'is-spend');
      },
    ),
    // Cuando algo no se puede por plata, se sacude el número que falta y no solo el botón.
    ctx.events.on('denied', ({ reason }) => reason.includes('Influencia') && replayClass(influenceBox, 'is-short')),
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
