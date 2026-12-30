import { touchSwitch } from '../../core/preferences';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import { hapticStopLabel, hapticStopOf, nextHapticStop, touchSwitches } from '../touchOptions';
import { createVolumeSlider } from '../volumeSlider';
import type { HudComponent, HudContext } from './context';

const touchHelp: Array<[string, string]> = [
  ['Tocar una tropa', 'la elige; dos toques, a todas las de su tipo'],
  ['Mantener y arrastrar', 'encierra un grupo en una caja (o el botón Área)'],
  ['Tocar el piso', 'mueve a las elegidas; dos toques, van peleando'],
  ['Tocar un rival', 'lo ataca; un edificio tuyo dañado, lo reparan'],
  ['Arrastrar el mapa', 'mueve la cámara; con el joystick, sin parar'],
  ['Dos dedos', 'pellizcar acerca o aleja; girarlos da vuelta la plaza'],
  ['Toque con dos dedos', 'cancela la orden o suelta la selección'],
  ['Arrastrar el minimapa', 'recorre todo el mapa de un barrido'],
  ['Mantener un botón', 'cuenta para qué sirve'],
];

const pointerHelp: Array<[string, string]> = [
  ['Clic / arrastrar', 'elige una tropa o un grupo (Shift suma)'],
  ['Clic derecho', 'mueve, ataca o repara según lo que haya debajo'],
  ['U I O · J K L · C V N', 'producir tropas (las de J K L se abren con el nivel) y construir'],
  ['M A D G P R B S', 'órdenes; Q W E habilidades; T mejoras'],
  ['Ctrl+1..9 / 1..9', 'arma y llama grupos'],
  ['Flechas / borde', 'mueven la cámara; Esc pausa'],
  ['Rueda · + / -', 'acercan o alejan hacia donde apunta el mouse'],
  ['F', 'recuadro que sigue a las tropas elegidas (clic en él cambia de vista)'],
  ['Z / X', 'giran el mapa a la izquierda o a la derecha'],
  ['Punto (.)', 'elige las tropas quietas; el rojo del minimapa marca dónde te atacan'],
];

const helpList = (rows: Array<[string, string]>, modifier: string): HTMLElement =>
  h(
    'dl',
    { class: `pauseHelp pauseHelp--${modifier}` },
    rows.flatMap(([term, text]) => [h('dt', { text: term }), h('dd', { text })]),
  );

/**
 * Pausa: una valla corta la calle y la plaza queda congelada atrás. Continuar es el botón grande;
 * reiniciar, volver al menú, el volumen, los ajustes del celular y un repaso de los controles
 * quedan a mano.
 */
export function createPauseMenu(ctx: HudContext): HudComponent {
  const option = (icon: PixelIcon, label: string, modifier: string, onPress: () => void): HTMLButtonElement => {
    const button = h('button', { class: `pauseOption pauseOption--${modifier} plate`, type: 'button' }, [
      h('span', { class: 'pauseOption__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { class: 'pauseOption__label', text: label }),
    ]);
    attachRipple(button);
    button.addEventListener('click', () => {
      replayClass(button, 'is-pressed');
      onPress();
    });
    return button;
  };

  const resume = option('play', 'Continuar', 'resume', () => ctx.actions.togglePause(false));
  const restart = option('returnBase', 'Reiniciar partida', 'restart', () => ctx.actions.rematch(ctx.store.getState().match.difficulty));
  const setup = option('flag', 'Menú principal', 'setup', () => ctx.actions.openSetup());
  const guide = option('question', 'Cómo jugar', 'guide', () => ctx.actions.openHelp());
  // Un toque pasa a la fuerza siguiente y se siente cómo queda.
  const canVibrate = ctx.actions.canVibrate();
  const vibration = option('vibrate', 'Vibración', 'vibration', () => ctx.actions.setHapticLevel(nextHapticStop(ctx.store.getState().preferences)));
  vibration.disabled = !canVibrate;
  const switches = touchSwitches
    .filter(({ key }) => key !== 'fullscreen')
    .map(({ key, label }) => ({ key, label, button: option(key === 'joystick' ? 'center' : 'hand', label, key, () => ctx.actions.setTouchSwitch(key, !touchSwitch(ctx.store.getState().preferences, key))) }));

  const sfxVolume = createVolumeSlider(ctx.store, ctx.actions, 'sfxVolume', 'Efectos');
  const musicVolume = createVolumeSlider(ctx.store, ctx.actions, 'musicVolume', 'Música');

  const help = h('details', { class: 'pauseMenu__help' }, [
    h('summary', { text: 'Controles' }),
    helpList(touchHelp, 'touch'),
    helpList(pointerHelp, 'pointer'),
  ]);

  const card = h('div', { class: 'pauseMenu__card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pauseTitle' }, [
    h('div', { class: 'pauseMenu__head' }, [
      h('h2', { class: 'pauseMenu__title', id: 'pauseTitle', text: 'Pausa' }),
      h('p', { class: 'pauseMenu__sub', text: 'Cuarto intermedio: la plaza espera' }),
    ]),
    h('div', { class: 'pauseMenu__body' }, [
      resume,
      h('div', { class: 'pauseMenu__row' }, [restart, setup]),
      h('div', { class: 'pauseMenu__row pauseMenu__volumes' }, [sfxVolume.el, musicVolume.el]),
      h('div', { class: 'pauseMenu__row' }, [guide, vibration]),
      h('div', { class: 'pauseMenu__row pauseMenu__row--touch' }, switches.map(({ button }) => button)),
      help,
    ]),
  ]);
  const backdrop = h('div', { class: 'pauseMenu__backdrop', 'aria-hidden': 'true' });
  backdrop.addEventListener('click', () => ctx.actions.togglePause(false));
  const el = h('div', { class: 'pauseMenu', hidden: true }, [backdrop, card]);

  const label = (button: HTMLElement, text: string, on: boolean): void => {
    button.querySelector('.pauseOption__label')!.textContent = text;
    button.setAttribute('aria-pressed', String(on));
  };
  const syncOptions = (): void => {
    const { preferences } = ctx.store.getState();
    const stop = canVibrate ? hapticStopOf(preferences) : null;
    label(vibration, canVibrate ? `Vibración: ${hapticStopLabel(stop)}` : 'Sin vibración', stop !== null);
    switches.forEach(({ key, label: name, button }) => {
      const on = touchSwitch(preferences, key);
      label(button, `${name}: ${on ? 'Sí' : 'No'}`, on);
    });
    sfxVolume.sync();
    musicVolume.sync();
  };

  const unsubs = [
    ctx.store.select(
      (s) => s.paused,
      (paused) => {
        el.hidden = !paused;
        document.body.dataset.paused = String(paused);
        if (!paused) return;
        replayClass(card, 'is-entering');
        resume.focus({ preventScroll: true });
      },
    ),
    ctx.store.select((s) => s.preferences, syncOptions),
  ];
  syncOptions();

  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      delete document.body.dataset.paused;
    },
  };
}
