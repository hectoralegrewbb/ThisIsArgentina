import type { VolumeChannel } from '../../core/preferences';
import { attachRipple, h, replayClass } from '../dom';
import { pixelIcon, type PixelIcon } from '../pixelIcons';
import type { HudComponent, HudContext } from './context';

const touchHelp: Array<[string, string]> = [
  ['Tocar una tropa', 'la elige; tocar dos veces elige a todas las de su tipo'],
  ['Mantener y arrastrar', 'elige un grupo con una caja'],
  ['Tocar el piso', 'mueve a las tropas elegidas'],
  ['Tocar un rival', 'lo ataca; un edificio tuyo dañado, lo reparan'],
  ['Joystick o dos dedos', 'mueven la cámara; pellizcar hace zoom'],
  ['Botón Zz del minimapa', 'elige las tropas que llevan rato quietas'],
  ['Recuadro', 'mandar tropas lejos abre un recuadro que las sigue; tocarlo cambia de vista'],
  ['Girar', 'las flechas al pie del minimapa giran el mundo a cada lado'],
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
 * Menú de pausa: el mundo queda congelado detrás. Continuar es el botón grande; reiniciar,
 * cambiar de facción, el volumen, la vibración y un repaso de controles quedan a mano.
 */
export function createPauseMenu(ctx: HudContext): HudComponent {
  const option = (icon: PixelIcon, label: string, modifier: string, onPress: () => void): HTMLButtonElement => {
    const button = h('button', { class: `pauseOption pauseOption--${modifier}`, type: 'button' }, [
      h('span', { class: 'pauseOption__icon', 'aria-hidden': 'true' }, [pixelIcon(icon)]),
      h('span', { text: label }),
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
  const guide = option('check', 'Cómo jugar', 'guide', () => ctx.actions.openHelp());
  const vibration = option('vibrate', 'Vibración', 'vibration', () => ctx.actions.setHapticsEnabled(!ctx.store.getState().preferences.haptics));

  const volume = (channel: VolumeChannel, label: string): { el: HTMLElement; sync: () => void } => {
    const input = h('input', { class: 'pauseVolume__range', type: 'range', min: '0', max: '100', step: '5', 'aria-label': `Volumen de ${label.toLowerCase()}` });
    const value = h('span', { class: 'pauseVolume__value' });
    const sync = (): void => {
      const percent = Math.round(ctx.store.getState().preferences[channel] * 100);
      input.value = String(percent);
      value.textContent = percent ? `${percent}%` : 'muda';
      input.style.setProperty('--fill', `${percent}%`);
    };
    input.addEventListener('input', () => ctx.actions.setVolume(channel, Number(input.value) / 100));
    input.addEventListener('change', () => ctx.actions.setVolume(channel, Number(input.value) / 100, true));
    const el = h('label', { class: `pauseVolume pauseVolume--${channel}` }, [
      h('span', { class: 'pauseVolume__head' }, [h('span', { text: label }), value]),
      input,
    ]);
    sync();
    return { el, sync };
  };
  const sfxVolume = volume('sfxVolume', 'Efectos');
  const musicVolume = volume('musicVolume', 'Música');

  const help = h('details', { class: 'pauseMenu__help' }, [
    h('summary', { text: 'Controles' }),
    helpList(touchHelp, 'touch'),
    helpList(pointerHelp, 'pointer'),
  ]);

  const card = h('div', { class: 'pauseMenu__card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pauseTitle' }, [
    h('div', { class: 'pauseMenu__head' }, [
      h('h2', { class: 'pauseMenu__title', id: 'pauseTitle', text: 'Pausa' }),
      h('p', { class: 'pauseMenu__sub', text: `${ctx.faction.name} · la plaza espera` }),
    ]),
    resume,
    h('div', { class: 'pauseMenu__row' }, [restart, setup]),
    h('div', { class: 'pauseMenu__row pauseMenu__volumes' }, [sfxVolume.el, musicVolume.el]),
    h('div', { class: 'pauseMenu__row' }, [guide, vibration]),
    help,
  ]);
  const backdrop = h('div', { class: 'pauseMenu__backdrop', 'aria-hidden': 'true' });
  backdrop.addEventListener('click', () => ctx.actions.togglePause(false));
  const el = h('div', { class: 'pauseMenu', hidden: true }, [backdrop, card]);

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
    ctx.store.select(
      (s) => s.preferences.haptics,
      (on) => vibration.setAttribute('aria-pressed', String(on)),
    ),
    ctx.store.select((s) => s.preferences.sfxVolume, sfxVolume.sync),
    ctx.store.select((s) => s.preferences.musicVolume, musicVolume.sync),
  ];
  vibration.setAttribute('aria-pressed', String(ctx.store.getState().preferences.haptics));

  return {
    el,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      delete document.body.dataset.paused;
    },
  };
}
