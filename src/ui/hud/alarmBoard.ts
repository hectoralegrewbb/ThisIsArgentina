import type { AlarmSnapshot } from '../../story/alarmMeter';
import { h, replayClass, setHidden, setText } from '../dom';
import { storyIcon } from '../pixel/storyIcons';

/** Lo que dice el cartel según cómo viene la cosa. */
export function alarmStatus(alarm: AlarmSnapshot): { state: 'disguised' | 'calm' | 'seen' | 'quiet'; text: string } {
  if (alarm.disguised > 0) return { state: 'disguised', text: `Sos amigo · ${alarm.disguised} s` };
  if (alarm.calm > 0) return { state: 'calm', text: `¡Corré! · ${alarm.calm} s` };
  if (alarm.seen) return { state: 'seen', text: 'Te están viendo' };
  return { state: 'quiet', text: 'Nadie te ve' };
}

/**
 * Alarma de infiltración (capítulo 5): un ojo, la barra que se llena mientras te ven y cómo
 * viene la cosa en una palabra. Late en rojo cuando suena y se pone dorada con la credencial.
 */
export function createAlarmBoard(): { el: HTMLElement; render(alarm: AlarmSnapshot | null): void } {
  const label = h('span', { class: 'alarm__label' }, [storyIcon('eye'), 'Alarma']);
  const status = h('span', { class: 'alarm__status', text: '' });
  const fill = h('span', { class: 'alarm__fill' });
  const el = h('span', { class: 'goal__alarm alarm', hidden: true }, [h('span', { class: 'alarm__row' }, [label, status]), h('span', { class: 'alarm__meter', 'aria-hidden': 'true' }, [fill])]);
  let trips = 0;

  const render = (alarm: AlarmSnapshot | null): void => {
    setHidden(el, !alarm);
    if (!alarm) {
      trips = 0;
      return;
    }
    if (alarm.trips > trips) replayClass(el, 'is-tripped');
    trips = alarm.trips;
    const { state, text } = alarmStatus(alarm);
    el.dataset.state = state;
    setText(status, text);
    fill.style.setProperty('--level', alarm.level.toFixed(3));
    el.setAttribute('aria-label', `Alarma al ${Math.round(alarm.level * 100)}%: ${text}`);
  };
  return { el, render };
}
