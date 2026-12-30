import '@fontsource-variable/pixelify-sans';
import './ui/styles/tokens.css';
import './ui/styles/loader.css';
import './ui/styles/hud.css';
import './ui/styles/hudLayout.css';
import './ui/styles/hudAnimations.css';
import './ui/styles/pixelTheme.css';
import './ui/styles/match.css';
import './ui/styles/picker.css';
import './ui/styles/pickerSteps.css';
import './ui/styles/homeMenu.css';
import './ui/styles/freeMode.css';
import './ui/styles/leaderArt.css';
import './ui/styles/shop.css';
import './ui/styles/hudPlus.css';
import './ui/styles/story.css';
import './ui/styles/storyBubble.css';
import './ui/styles/missionEnd.css';
import './ui/styles/clipping.css';
import './ui/styles/howTo.css';
import './ui/styles/hudGrid.css';
import './ui/styles/followFrame.css';
import './ui/styles/turnEdges.css';
import './ui/styles/unitSheet.css';
import './ui/styles/touchControls.css';
import './ui/styles/mission.css';
import './ui/styles/missionOptions.css';
import './ui/styles/bronzeTheme.css';
import './ui/styles/hudBronze.css';
import Phaser from 'phaser';
import { createFeedback } from './audio/feedback';
import { bindSound } from './audio/soundBindings';
import { createSoundEngine } from './audio/soundEngine';
import { GameActions } from './core/actions';
import { createGameEvents } from './core/events';
import { GameClock } from './core/gameClock';
import { createInitialState } from './core/gameState';
import { perTeam } from './core/teams';
import { createHaptics } from './core/haptics';
import { loadLastSetup, loadPreferences, safeStorage } from './core/preferences';
import { createStore } from './core/store';
import { getFaction } from './factions';
import { getMap } from './maps';
import { BattleScene, type BattleDebug } from './scenes/battleScene';
import { BootScene } from './scenes/bootScene';
import { mountHud } from './ui/hud/hud';
import { bindKeyboard } from './ui/keyboard';
import { runLoader } from './ui/loader';
import { createFactionPicker } from './ui/setup/factionPicker';
import { createHowToPlay } from './ui/setup/howToPlay';
import { createStoryScreen } from './ui/setup/storyScreen';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const preferences = loadPreferences(safeStorage(), prefersReducedMotion);
const lastSetup = loadLastSetup(safeStorage());
// Arranca en la pantalla de elección; detrás se ve la plaza con la última facción jugada.
const startFaction = lastSetup.factionId ?? 'peronismo';
const backdropRival = lastSetup.enemyFactionId ?? (startFaction === 'derecha' ? 'peronismo' : 'derecha');
const store = createStore(createInitialState(startFaction, preferences, { difficulty: lastSetup.difficulty, enemyFactionId: backdropRival, phase: 'setup', mapId: getMap(lastSetup.mapId).id }));
const events = createGameEvents();
const haptics = createHaptics(navigator, preferences.haptics);
// Sonido 8-bit hecho por código: arranca con el primer toque o tecla (regla de los navegadores).
const sound = createSoundEngine({ sfx: preferences.sfxVolume, music: preferences.musicVolume });
sound.unlockOn(window);
const actions = new GameActions(store, events, createFeedback(haptics, sound), new GameClock());
bindSound(sound, store, events);

// Si el jugador cambia de pestaña o bloquea el teléfono, la partida espera y el audio calla.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) actions.togglePause(true);
  sound.setSuspended(document.hidden);
});

const debug: BattleDebug = { finish: () => undefined, placeAnywhere: () => undefined, boom: () => false, life: () => ({ civilians: 0, cars: 0, broken: 0 }), zoom: () => 1, view: () => ({ col: 0, row: 0 }), follow: () => ({ visible: false, x: 0, y: 0, width: 0 }), tapBase: () => false, relic: () => false, relics: () => ({ onMap: 0, carried: 0, delivered: perTeam(() => 0) }), emote: () => 0, pixelAudit: () => [] };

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
    scene: [new BootScene(markReady), new BattleScene({ store, actions, events, sound, registerDebug: (api) => Object.assign(debug, api) })],
  });

  const ui = document.getElementById('ui')!;
  // El HUD se arma para una facción: si cambia, se desmonta y se vuelve a montar.
  let unmountHud = mountHud(ui, { store, actions, events, faction: getFaction(store.getState().factionId) });
  store.select(
    (state) => state.factionId,
    (factionId) => {
      unmountHud();
      unmountHud = mountHud(ui, { store, actions, events, faction: getFaction(factionId) });
    },
  );
  ui.append(createFactionPicker(store, actions, lastSetup).el, createStoryScreen(store, actions, events).el, createHowToPlay(store, actions, events).el);
  bindKeyboard(actions, store);
  await runLoader(gameReady);
  document.body.classList.add('is-playing');
}

// Ganchito para depurar y para los tests E2E: leer el estado, dar Influencia y cerrar la partida al instante.
(window as unknown as { __tia: unknown }).__tia = {
  getState: store.getState,
  gain: (amount: number) => actions.gainResources(amount),
  finish: (phase: 'won' | 'lost') => debug.finish(phase),
  placeAnywhere: () => debug.placeAnywhere(),
  boom: () => debug.boom(),
  life: () => debug.life(),
  zoom: () => debug.zoom(),
  view: () => debug.view(),
  follow: () => debug.follow(),
  tapBase: (team: 'player' | 'enemy' = 'player') => debug.tapBase(team),
  relic: (kind: 'choripan' | 'maletin' | 'jubilados' | 'ensobrados' = 'maletin') => debug.relic(kind),
  relics: () => debug.relics(),
  emote: () => debug.emote(),
  pixelAudit: () => debug.pixelAudit(),
  chapter: (chapterId: string) => actions.startChapter(chapterId),
};

void start();
