import type { GameState, MinimapSnapshot, Team } from '../../core/gameState';
import { seatFaction } from '../../core/seats';
import { getMode } from '../../core/teams';
import { getFaction } from '../../factions';
import { getMap, getMatchMap } from '../../maps';
import type { MapDef } from '../../maps/types';
import { isScripted } from '../../story/chapters';
import { isFoeOfPlayer } from '../../world/teamTint';
import type { PixelCanvas } from '../../world/pixel/pixelCanvas';
import { attachRipple, h, replayClass } from '../dom';
import type { HudComponent, HudContext } from './context';
import { drawMinimapGround, drawMinimapMarks, minimapCell, minimapSize } from './minimapArt';

/** Cada pixel del minimapa mide esto en pantalla. */
const pixelSize = 2;
/** Barriendo con el dedo se siente un tope cada tanto recorrido (fracción del mapa). */
const sweepTick = 0.09;
const pingMs = 700;

const mapOf = (state: GameState): MapDef => (isScripted(state.chapterId) ? getMap(state.mapId) : getMatchMap(state.mapId, getMode(state.mode).id));

/**
 * Minimapa: el rombo de la plaza en miniatura, sin marco, en el mismo pixel art del mapa.
 * Tocar salta ahí y arrastrar el dedo barre la cámara. Donde te atacan late un anillo rojo y,
 * si hay tropas quietas, un botón las elige.
 */
export function createMinimap(ctx: HudContext): HudComponent {
  const canvas = h('canvas', { class: 'minimap__canvas', 'aria-hidden': 'true' });
  const idleCount = h('span', { class: 'idleChip__count' });
  const idleChip = h('button', { class: 'idleChip', type: 'button', hidden: true }, [h('span', { class: 'idleChip__zz', 'aria-hidden': 'true', text: 'Zz' }), idleCount]);
  attachRipple(idleChip);
  idleChip.addEventListener('click', () => {
    replayClass(idleChip, 'is-pressed');
    ctx.actions.selectIdleTroops();
  });
  const el = h('section', { class: 'hud__minimap minimap', 'aria-label': 'Minimapa. Tocá para mover la cámara' }, [canvas, idleChip]);
  const context = canvas.getContext('2d');
  let dirty = true;
  let snapshot: MinimapSnapshot = ctx.store.getState().minimap;
  let ground: { key: string; image: ImageData } | null = null;
  const playerColor = ctx.faction.palette.primary;
  /**
   * Color de cada bando: el tuyo, celeste tu aliado; en el mano a mano el rival va azul como
   * siempre y con varios rivales cada uno con el color de su facción para distinguirlos.
   */
  const colorOf = (team: Team | null): string => {
    if (!team) return '#f4f6fb';
    if (team === 'player') return playerColor;
    const state = ctx.store.getState();
    if (!isFoeOfPlayer(team)) return '#7dc8ff';
    if (getMode(state.mode).seats.length <= 2) return '#4f7df0';
    return getFaction(seatFaction(state, team)).palette.primary;
  };

  const resize = (): void => {
    const cssWidth = canvas.getBoundingClientRect().width;
    if (!cssWidth) return;
    const { width, height } = minimapSize(cssWidth, pixelSize);
    canvas.width = width;
    canvas.height = height;
    canvas.style.aspectRatio = `${width} / ${height}`;
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  /** El piso se dibuja una vez por mapa, giro y tamaño. */
  const groundImage = (g: CanvasRenderingContext2D): ImageData => {
    const state = ctx.store.getState();
    const map = mapOf(state);
    const key = `${map.id}:${map.cols}:${state.viewQuarter}:${canvas.width}`;
    if (ground?.key !== key) {
      const art: PixelCanvas = drawMinimapGround(map, state.viewQuarter, canvas.width, canvas.height);
      const image = g.createImageData(canvas.width, canvas.height);
      image.data.set(art.data);
      ground = { key, image };
    }
    return ground.image;
  };

  const draw = (): void => {
    if (!context || !dirty || canvas.width < 8) return;
    dirty = false;
    context.putImageData(groundImage(context), 0, 0);
    const still = ctx.store.getState().preferences.reducedMotion;
    drawMinimapMarks(context, snapshot, { width: canvas.width, height: canvas.height }, colorOf, still ? 0.5 : (performance.now() % pingMs) / pingMs);
    // Mientras haya ataques, se redibuja cada cuadro para que el anillo lata.
    if (snapshot.pings.length && !still) dirty = true;
  };

  const cellAt = (event: PointerEvent): { u: number; v: number } => {
    const rect = canvas.getBoundingClientRect();
    return minimapCell(((event.clientX - rect.left) / rect.width) * canvas.width, ((event.clientY - rect.top) / rect.height) * canvas.height, canvas.width, canvas.height);
  };
  const inside = (value: number): number => Math.min(1, Math.max(0, value));

  let sweeping: { pointerId: number; u: number; v: number } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    const { u, v } = cellAt(event);
    if (u < -0.12 || v < -0.12 || u > 1.12 || v > 1.12) return;
    canvas.setPointerCapture(event.pointerId);
    sweeping = { pointerId: event.pointerId, u, v };
    ctx.actions.jumpCamera(inside(u), inside(v));
    replayClass(el, 'is-pinged');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (sweeping?.pointerId !== event.pointerId) return;
    const { u, v } = cellAt(event);
    if (Math.hypot(u - sweeping.u, v - sweeping.v) >= sweepTick) {
      sweeping = { pointerId: event.pointerId, u, v };
      ctx.actions.feel('tick');
    }
    ctx.actions.sweepCamera(inside(u), inside(v));
  });
  const release = (event: PointerEvent): void => {
    if (sweeping?.pointerId === event.pointerId) sweeping = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const unsubs = [
    ctx.store.select(
      (s) => s.minimap,
      (value) => {
        if (value.pings.length > snapshot.pings.length) replayClass(el, 'is-alarmed');
        snapshot = value;
        dirty = true;
      },
    ),
    ctx.store.select(
      (s) => s.viewQuarter,
      (quarter, previous) => {
        // El rombo hace un medio giro corto hacia el mismo lado que el mundo.
        dirty = true;
        el.dataset.turn = (quarter - (previous ?? 0) + 4) % 4 === 1 ? 'right' : 'left';
        replayClass(canvas, 'is-turning');
      },
    ),
    ctx.store.select(
      (s) => s.idleUnits.length,
      (count) => {
        const wasHidden = idleChip.hidden;
        idleChip.hidden = count === 0;
        idleCount.textContent = String(count);
        const label = `${count} ${count === 1 ? 'tropa sin órdenes' : 'tropas sin órdenes'}. Tocá para elegirlas (tecla .)`;
        idleChip.setAttribute('aria-label', label);
        idleChip.title = label;
        if (count && wasHidden) replayClass(idleChip, 'is-entering');
      },
    ),
  ];

  return {
    el,
    update: draw,
    destroy: () => {
      unsubs.forEach((unsub) => unsub());
      observer.disconnect();
    },
  };
}
