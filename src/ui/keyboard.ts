import type { GameActions } from '../core/actions';
import type { GameState } from '../core/gameState';
import type { Store } from '../core/store';
import type { TroopKind } from '../units/troops';
import { orderInfo, orderKinds, type OrderKind } from '../units/orders';

const orderByKey = new Map<string, OrderKind>(orderKinds.map((kind) => [orderInfo[kind].key.toLowerCase(), kind]));
const abilityByCode: Record<string, number> = { KeyQ: 0, KeyW: 1, KeyE: 2 };
const produceByKey: Record<string, TroopKind> = { u: 'melee', i: 'ranged', o: 'tank', j: 'meleeAlt', k: 'rangedAlt', l: 'tankAlt' };

/** Ilumina el botón del HUD que corresponde a la tecla, para que el atajo se "sienta". */
function pressFeedback(key: string): void {
  const button = document.querySelector<HTMLElement>(`#hud [data-key="${key}"]`);
  if (!button) return;
  button.classList.add('is-keyPressed');
  window.setTimeout(() => button.classList.remove('is-keyPressed'), 140);
}

/**
 * Atajos de PC estilo RTS:
 * Q/W/E habilidades · U/I/O y J/K/L producir · C construir · M A D G P B S órdenes · Ctrl o Shift + 1..9 arma grupo,
 * 1..9 lo llama (dos veces centra) · Ctrl+A todo el ejército · Esc cancela o suelta
 * · T abre la tienda de mejoras · R repara · Espacio centra · H oculta el HUD · Esc o Pausa pausan
 * · flechas mueven la cámara (las maneja Phaser). En pausa solo responden Esc y Pausa.
 */
export function bindKeyboard(actions: GameActions, store: Store<GameState>): () => void {
  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.altKey || store.getState().match.phase === 'setup') return;
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    const command = event.ctrlKey || event.metaKey;
    const state = store.getState();
    if (event.code === 'Pause') {
      actions.togglePause();
      return;
    }
    if (state.paused) {
      if (event.key === 'Escape') actions.togglePause(false);
      return;
    }

    const digit = /^Digit([1-9])$/.exec(event.code);
    if (digit) {
      const slot = Number(digit[1]);
      if (command || event.shiftKey) {
        event.preventDefault();
        actions.assignGroup(slot);
      } else actions.recallGroup(slot);
      return;
    }
    if (command) {
      if (event.code === 'KeyA') {
        event.preventDefault();
        pressFeedback('Ctrl+A');
        actions.selectAllArmy();
      }
      return;
    }

    if (event.code in abilityByCode) {
      const slot = abilityByCode[event.code];
      pressFeedback(['Q', 'W', 'E'][slot]);
      actions.castAbility(slot);
      return;
    }
    const key = event.key.toLowerCase();
    const order = orderByKey.get(key);
    if (order) {
      pressFeedback(orderInfo[order].key);
      actions.requestOrder(order);
      return;
    }
    switch (key) {
      case 'u':
      case 'i':
      case 'o':
      case 'j':
      case 'k':
      case 'l':
        pressFeedback(key.toUpperCase());
        actions.produce(produceByKey[key]);
        break;
      case 'c':
      case 'v':
      case 'n':
        pressFeedback(key.toUpperCase());
        actions.buildStructure(['c', 'v', 'n'].indexOf(key));
        break;
      case ' ':
        event.preventDefault();
        actions.centerCamera();
        break;
      case 'h':
        actions.toggleHud();
        break;
      case '.':
        actions.selectIdleTroops();
        break;
      case 'f':
        actions.toggleFollow();
        break;
      case 'z':
      case 'x':
        pressFeedback(key.toUpperCase());
        actions.turnView(key === 'x' ? 1 : -1);
        break;
      case 't':
        pressFeedback('T');
        actions.toggleShop();
        break;
      case 'escape':
        if (state.placing) actions.cancelPlacement();
        else if (state.trayOpen) actions.toggleTray(false);
        else if (state.shopOpen) actions.toggleShop(false);
        else if (state.sheetOpen) actions.toggleSheet(false);
        else if (state.pendingOrder) actions.cancelOrder();
        else if (state.selection.length) actions.deselect();
        else actions.togglePause(true);
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
