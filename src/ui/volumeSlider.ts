import type { GameActions } from '../core/actions';
import type { GameState } from '../core/gameState';
import type { VolumeChannel } from '../core/preferences';
import type { Store } from '../core/store';
import { h } from './dom';

export interface VolumeSlider {
  el: HTMLElement;
  /** Relee el volumen guardado y mueve la barra. */
  sync(): void;
}

/** Barra de volumen pixel art (efectos o música): suena una muestra al soltarla. La usan la pausa y los ajustes. */
export function createVolumeSlider(store: Store<GameState>, actions: GameActions, channel: VolumeChannel, label: string): VolumeSlider {
  const input = h('input', { class: 'pauseVolume__range', type: 'range', min: '0', max: '100', step: '5', 'aria-label': `Volumen de ${label.toLowerCase()}` });
  const value = h('span', { class: 'pauseVolume__value' });
  const sync = (): void => {
    const percent = Math.round(store.getState().preferences[channel] * 100);
    input.value = String(percent);
    value.textContent = percent ? `${percent}%` : 'muda';
    input.style.setProperty('--fill', `${percent}%`);
  };
  input.addEventListener('input', () => actions.setVolume(channel, Number(input.value) / 100));
  input.addEventListener('change', () => actions.setVolume(channel, Number(input.value) / 100, true));
  const el = h('label', { class: `pauseVolume pauseVolume--${channel}` }, [h('span', { class: 'pauseVolume__head' }, [h('span', { text: label }), value]), input]);
  sync();
  return { el, sync };
}
