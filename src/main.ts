import '@fontsource-variable/pixelify-sans';
import './ui/styles/tokens.css';
import './ui/styles/loader.css';
import './ui/styles/hud.css';
import './ui/styles/hudLayout.css';
import './ui/styles/hudAnimations.css';
import './ui/styles/pixelTheme.css';
import './ui/styles/match.css';
import Phaser from 'phaser';
import { GameActions } from './core/actions';
import { createGameEvents } from './core/events';
import { createInitialState } from './core/gameState';
import { createHaptics } from './core/haptics';
import { loadPreferences, safeStorage } from './core/preferences';
import { createStore } from './core/store';
import { getFaction, type FactionId } from './factions';
import { plazaDeMayo } from './maps/plazaDeMayo';
import { BattleScene } from './scenes/battleScene';
import { BootScene } from './scenes/bootScene';
import { mountHud } from './ui/hud/hud';
import { bindKeyboard } from './ui/keyboard';
import { runLoader } from './ui/loader';

const playerFactionId: FactionId = 'peronismo';
const enemyFactionId: FactionId = 'derecha';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const preferences = loadPreferences(safeStorage(), prefersReducedMotion);
const store = createStore(createInitialState(playerFactionId, preferences));
const events = createGameEvents();
const haptics = createHaptics(navigator, preferences.haptics);
const actions = new GameActions(store, events, haptics);

const debug: { finish(phase: 'won' | 'lost'): void } = { finish: () => undefined };

let markReady: () => void = () => undefined;
const gameReady = new Promise<void>((resolve) => {
  markReady = resolve;
});

async function start(): Promise<void> {
  // Phaser dibuja texto en canvas: la fuente tiene que estar lista antes del primer frame.
  await document.fonts.load('700 22px "Pixelify Sans Variable"').catch(() => undefined);

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#16213a',
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    pixelArt: true,
    roundPixels: true,
    render: { antialias: false, powerPreference: 'high-performance' },
    input: { activePointers: 3 },
    scene: [new BootScene(markReady), new BattleScene({ store, actions, events, map: plazaDeMayo, enemyFactionId, registerDebug: (api) => Object.assign(debug, api) })],
  });

  mountHud(document.getElementById('ui')!, { store, actions, events, faction: getFaction(playerFactionId) });
  bindKeyboard(actions, store);
  await runLoader(gameReady);
  document.body.classList.add('is-playing');
}

// Ganchito para depurar y para los tests E2E: leer el estado y cerrar la partida al instante.
(window as unknown as { __tia: unknown }).__tia = { getState: store.getState, finish: (phase: 'won' | 'lost') => debug.finish(phase) };

void start();
