import type { GameActions } from '../../core/actions';
import type { GameState } from '../../core/gameState';
import { hapticLevels } from '../../core/haptics';
import { hapticLevelOf, touchSwitch } from '../../core/preferences';
import type { Store } from '../../core/store';
import { attachRipple, h } from '../dom';
import { hapticLabels, touchSwitches } from '../touchOptions';
import { createVolumeSlider } from '../volumeSlider';
import type { PickerStep } from './pickerKit';

/** Interruptor grande de ajustes: aria-pressed marca si está prendido. */
function toggle(label: string, hint: string, modifier: string, onPress: () => void): HTMLButtonElement {
  const button = h('button', { class: `settings__toggle settings__toggle--${modifier}`, type: 'button' }, [
    h('span', { class: 'settings__toggleText' }, [h('strong', { text: label }), h('span', { text: hint })]),
    h('span', { class: 'settings__switch', 'aria-hidden': 'true' }, [h('span', { class: 'settings__knob' })]),
  ]);
  attachRipple(button);
  button.addEventListener('click', onPress);
  return button;
}

/** Ajustes desde el menú de inicio: sonido, vibración con su fuerza, menos movimiento y lo del celular. */
export function createSettingsStep(store: Store<GameState>, actions: GameActions): PickerStep {
  const preferences = (): GameState['preferences'] => store.getState().preferences;
  const sfx = createVolumeSlider(store, actions, 'sfxVolume', 'Efectos');
  const music = createVolumeSlider(store, actions, 'musicVolume', 'Música');
  const canVibrate = actions.canVibrate();
  const vibration = toggle('Vibración', canVibrate ? 'El celular responde a cada toque y a cada golpe' : 'Este navegador no deja vibrar al celular', 'vibration', () => actions.setHapticsEnabled(!preferences().haptics));
  vibration.disabled = !canVibrate;
  const motion = toggle('Menos movimiento', 'Menos sacudidas, partículas y giros en el mapa', 'motion', () => actions.setReducedMotion(!preferences().reducedMotion));

  // Elegir la fuerza hace vibrar una muestra: se compara con el dedo.
  const levels = hapticLevels.map((level) => {
    const chip = h('button', { class: 'settings__level plate', type: 'button', role: 'radio', 'data-level': level, text: hapticLabels[level] });
    attachRipple(chip);
    chip.addEventListener('click', () => {
      actions.setHapticLevel(level);
      sync();
    });
    return { level, chip };
  });
  const strength = h('div', { class: 'settings__levels', role: 'radiogroup', 'aria-label': 'Fuerza de la vibración' }, levels.map(({ chip }) => chip));

  const touch = touchSwitches.map(({ key, label, hint }) => ({
    key,
    button: toggle(label, hint, key, () => {
      actions.setTouchSwitch(key, !touchSwitch(preferences(), key));
      sync();
    }),
  }));

  function sync(): void {
    const current = preferences();
    sfx.sync();
    music.sync();
    vibration.setAttribute('aria-pressed', String(canVibrate && current.haptics));
    motion.setAttribute('aria-pressed', String(current.reducedMotion));
    strength.hidden = !canVibrate || !current.haptics;
    levels.forEach(({ level, chip }) => chip.setAttribute('aria-checked', String(level === hapticLevelOf(current))));
    touch.forEach(({ key, button }) => button.setAttribute('aria-pressed', String(touchSwitch(current, key))));
  }
  // El interruptor cambia en el acto, sin esperar a reabrir el paso.
  vibration.addEventListener('click', sync);
  motion.addEventListener('click', sync);

  const el = h('section', { class: 'picker__step picker__step--settings', 'data-step': 'settings' }, [
    h('div', { class: 'settings__group' }, [h('h3', { class: 'settings__label', text: 'Sonido' }), sfx.el, music.el]),
    h('div', { class: 'settings__group' }, [h('h3', { class: 'settings__label', text: 'Sensaciones' }), vibration, strength, motion]),
    h('div', { class: 'settings__group settings__group--touch' }, [h('h3', { class: 'settings__label', text: 'En el celular' }), ...touch.map(({ button }) => button)]),
  ]);

  return {
    el,
    title: 'Ajustes',
    render: sync,
  };
}
