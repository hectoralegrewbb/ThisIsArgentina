import type { VibrateCapable } from './haptics';

/** Pausa entre los dos golpecitos de un patrón largo. */
const secondPulseMs = 90;

/** iOS como número (17.4 es 1704) desde el que existe el interruptor y en el que Apple lo cerró. */
const switchSince = 1704;
const switchClosed = 2605;

/** Versión de iOS del navegador. Desde iOS 26 Safari congela la de "iPhone OS": vale la más alta que diga. */
function iosVersion(userAgent: string): number {
  const found = [/Version\/(\d+)\.(\d+)/, /OS (\d+)_(\d+)(?:_\d+)? like Mac/].flatMap((pattern) => {
    const match = pattern.exec(userAgent);
    return match ? [Number(match[1]) * 100 + Number(match[2])] : [];
  });
  return Math.max(0, ...found);
}

/**
 * Safari no tiene `navigator.vibrate`, pero de iOS 17.4 a 26.4 el interruptor nativo
 * (`<input type="checkbox" switch>`) da un golpecito al cambiar, también si lo cambia su `<label>`.
 * Alcanza para sentir los toques: un pulso siempre igual, y dos si el patrón tiene más de uno.
 * Solo anda dentro de un gesto del jugador; lo que pasa solo en el mapa no vibra en iPhone. En iOS
 * 26.5 Apple dejó de darlo cuando lo mueve un script: ahí no hay forma de vibrar desde la web.
 */
function createSwitchPulse(doc: Document): VibrateCapable {
  let label: HTMLLabelElement | null = null;
  const pulse = (): void => {
    if (!label) {
      label = doc.createElement('label');
      const input = doc.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.append(input);
      label.setAttribute('aria-hidden', 'true');
      label.style.display = 'none';
      doc.body.append(label);
    }
    label.click();
  };
  return {
    vibrate: (pattern) => {
      pulse();
      if (Array.isArray(pattern) && pattern.length > 2) window.setTimeout(pulse, secondPulseMs);
      return true;
    },
  };
}

const isTouchApple = (nav: Navigator): boolean => /iP(hone|ad|od)/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);

const hasSwitchPulse = (nav: Navigator): boolean => {
  const version = iosVersion(nav.userAgent);
  return isTouchApple(nav) && version >= switchSince && version < switchClosed;
};

/** Con qué vibra este dispositivo: el motor de siempre, el interruptor de iOS o nada. */
export function vibrationTarget(nav: Navigator = navigator, doc: Document = document): VibrateCapable | undefined {
  if (typeof nav.vibrate === 'function') return nav;
  return hasSwitchPulse(nav) ? createSwitchPulse(doc) : undefined;
}
