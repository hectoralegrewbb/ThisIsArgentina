import './ui/styles/index.css';
import Phaser from 'phaser';
import { createFeedback } from './audio/feedback';
import { bindSound } from './audio/soundBindings';
import { createSoundEngine } from './audio/soundEngine';
import { GameActions } from './core/actions';
import { createGameEvents } from './core/events';
import { GameClock } from './core/gameClock';
import { createInitialState } from './core/gameState';
import { perTeam } from './core/teams';
import { bindHaptics } from './core/hapticBindings';
import { createHaptics } from './core/haptics';
import { vibrationTarget } from './core/iosHaptics';
import { hapticLevelOf, loadLastSetup, loadPreferences, safeStorage } from './core/preferences';
import { createStore } from './core/store';
import type { WorldProbe } from './core/worldProbe';
import { getFaction } from './factions';
import { getMap } from './maps';
import { BattleScene, type BattleDebug } from './scenes/battleScene';
import { BootScene } from './scenes/bootScene';
import { bindFocusRing } from './ui/focusRing';
import { mountHud } from './ui/hud/hud';
import { bindKeyboard } from './ui/keyboard';
import { runLoader } from './ui/loader';
import { bindMobileShell } from './ui/mobileShell';
import { installMaterials } from './ui/pixel/materials';
import { bindPressFeedback } from './ui/pressFeedback';
import { createFactionPicker } from './ui/setup/factionPicker';
import { createHowToPlay } from './ui/setup/howToPlay';
import { createStoryScreen } from './ui/setup/storyScreen';

installMaterials();
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const preferences = loadPreferences(safeStorage(), prefersReducedMotion);
const lastSetup = loadLastSetup(safeStorage());
// Arranca en la pantalla de elección; detrás se ve la plaza con la última facción jugada.
const startFaction = lastSetup.factionId ?? 'peronismo';
const backdropRival = lastSetup.enemyFactionId ?? (startFaction === 'derecha' ? 'peronismo' : 'derecha');
const store = createStore(createInitialState(startFaction, preferences, { difficulty: lastSetup.difficulty, enemyFactionId: backdropRival, phase: 'setup', mapId: getMap(lastSetup.mapId).id }));
const events = createGameEvents();
const haptics = createHaptics(vibrationTarget(), preferences.haptics, { level: hapticLevelOf(preferences) });
// Sonido 8-bit hecho por código: arranca con el primer toque o tecla (regla de los navegadores).
const sound = createSoundEngine({ sfx: preferences.sfxVolume, music: preferences.musicVolume });
sound.unlockOn(window);
const actions = new GameActions(store, events, createFeedback(haptics, sound), new GameClock());
bindSound(sound, store, events);
bindHaptics(store, actions);
/** Preguntas del HUD al mapa: las contesta la escena mientras corre. */
const probe: WorldProbe = { speakerAt: () => null };

// Si el jugador cambia de pestaña o bloquea el teléfono, la partida espera y el audio calla.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) actions.togglePause(true);
  sound.setSuspended(document.hidden);
});

const debug: BattleDebug = { finish: () => undefined, placeAnywhere: () => undefined, boom: () => false, life: () => ({ civilians: 0, cars: 0, broken: 0 }), zoom: () => 1, view: () => ({ col: 0, row: 0 }), worldDrawn: () => true, follow: () => ({ visible: false, x: 0, y: 0, width: 0 }), tapBase: () => false, relic: () => false, relics: () => ({ onMap: 0, carried: 0, delivered: perTeam(() => 0) }), emote: () => 0, pixelAudit: () => [] };

let markReady: () => void = () => undefined;
const gameReady = new Promise<void>((resolve) => {
  markReady = resolve;
});

async function start(): Promise<void> {
  // La letra tiene que estar lista antes de medir globos y carteles.
  await Promise.all(['400 16px "Tia Pixel"', '700 16px "Tia Pixel"', '700 24px "Tia Pixel Grande"'].map((font) => document.fonts.load(font))).catch(() => undefined);

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#16213a',
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    pixelArt: true,
    roundPixels: true,
    render: { antialias: false, powerPreference: 'high-performance' },
    input: { activePointers: 3 },
    scene: [new BootScene(markReady), new BattleScene({ store, actions, events, sound, probe, registerDebug: (api) => Object.assign(debug, api) })],
  });

  const ui = document.getElementById('ui')!;
  // El HUD se arma para una facción: si cambia, se desmonta y se vuelve a montar.
  let unmountHud = mountHud(ui, { store, actions, events, probe, faction: getFaction(store.getState().factionId) });
  store.select(
    (state) => state.factionId,
    (factionId) => {
      unmountHud();
      unmountHud = mountHud(ui, { store, actions, events, probe, faction: getFaction(factionId) });
    },
  );
  ui.append(createFactionPicker(store, actions, lastSetup).el, createStoryScreen(store, actions, events).el, createHowToPlay(store, actions, events).el);
  bindKeyboard(actions, store);
  bindFocusRing();
  bindPressFeedback(ui, actions);
  bindMobileShell(store);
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
  worldDrawn: () => debug.worldDrawn(),
  follow: () => debug.follow(),
  tapBase: (team: 'player' | 'enemy' = 'player') => debug.tapBase(team),
  relic: (kind: 'choripan' | 'maletin' | 'jubilados' | 'ensobrados' = 'maletin') => debug.relic(kind),
  relics: () => debug.relics(),
  emote: () => debug.emote(),
  pixelAudit: () => debug.pixelAudit(),
  chapter: (chapterId: string) => actions.startChapter(chapterId),
};

void start();
