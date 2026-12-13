import type { GameActions } from '../../core/actions';
import type { GameState } from '../../core/gameState';
import type { Store } from '../../core/store';
import { attachRipple, h } from '../dom';
import { createVolumeSlider } from '../volumeSlider';
import type { PickerStep } from './pickerKit';

/** Interruptor grande de ajustes: aria-pressed marca si está prendido. */
function toggle(label: string, hint: string, onPress: () => void): HTMLButtonElement {
  const button = h('button', { class: 'settings__toggle', type: 'button' }, [
    h('span', { class: 'settings__toggleText' }, [h('strong', { text: label }), h('span', { text: hint })]),
    h('span', { class: 'settings__switch', 'aria-hidden': 'true' }, [h('span', { class: 'settings__knob' })]),
  ]);
  attachRipple(button);
  button.addEventListener('click', onPress);
  return button;
}

/** Ajustes desde el menú de inicio: volumen de efectos y música, vibración y menos movimiento. */
export function createSettingsStep(store: Store<GameState>, actions: GameActions): PickerStep {
  const sfx = createVolumeSlider(store, actions, 'sfxVolume', 'Efectos');
  const music = createVolumeSlider(store, actions, 'musicVolume', 'Música');
  const vibration = toggle('Vibración', 'El celular responde a cada toque y a cada golpe', () => actions.setHapticsEnabled(!store.getState().preferences.haptics));
  const motion = toggle('Menos movimiento', 'Menos sacudidas, partículas y giros en el mapa', () => actions.setReducedMotion(!store.getState().preferences.reducedMotion));
  vibration.classList.add('settings__toggle--vibration');
  motion.classList.add('settings__toggle--motion');

  const sync = (): void => {
    const { haptics, reducedMotion } = store.getState().preferences;
    sfx.sync();
    music.sync();
    vibration.setAttribute('aria-pressed', String(haptics));
    motion.setAttribute('aria-pressed', String(reducedMotion));
  };
  // El interruptor cambia en el acto, sin esperar a reabrir el paso.
  vibration.addEventListener('click', sync);
  motion.addEventListener('click', sync);

  const el = h('section', { class: 'picker__step picker__step--settings', 'data-step': 'settings' }, [
    h('div', { class: 'settings__group' }, [h('h3', { class: 'settings__label', text: 'Sonido' }), sfx.el, music.el]),
    h('div', { class: 'settings__group' }, [h('h3', { class: 'settings__label', text: 'Sensaciones' }), vibration, motion]),
  ]);

  return {
    el,
    title: 'Ajustes',
    render: sync,
  };
}
