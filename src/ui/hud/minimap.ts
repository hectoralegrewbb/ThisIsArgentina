import type { MinimapSnapshot, Team } from '../../core/gameState';
import { seatFaction } from '../../core/seats';
import { getMode } from '../../core/teams';
import { getFaction } from '../../factions';
import { isFoeOfPlayer } from '../../world/teamTint';
import { minimapToNormalized, normalizedToMinimap } from '../../world/isoMath';
import { attachRipple, h, replayClass } from '../dom';
import type { HudComponent, HudContext } from './context';

/**
 * Minimapa táctil: rombo del mapa, puntos, unidades y lo que ve la cámara. Tocar = saltar ahí.
 * Donde te atacan aparece un anillo rojo que late, y arriba a la izquierda un botón avisa
 * cuántas tropas llevan rato quietas (tocarlo las elige).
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
  const el = h('section', { class: 'hud__minimap minimap', 'aria-label': 'Minimapa. Tocá para mover la cámara' }, [
    canvas,
    idleChip,
  ]);
  const context = canvas.getContext('2d');
  let dirty = true;
  let snapshot: MinimapSnapshot = ctx.store.getState().minimap;
  const playerColor = ctx.faction.palette.primary;
  /**
   * Color de cada bando en el minimapa: el tuyo, celeste tu aliado; en el mano a mano el rival va
   * azul como siempre y con varios rivales cada uno con el color de su facción para distinguirlos.
   */
  const colorOf = (team: Team | null, fallback: string): string => {
    if (!team) return fallback;
    if (team === 'player') return playerColor;
    const state = ctx.store.getState();
    if (!isFoeOfPlayer(team)) return '#7dc8ff';
    if (getMode(state.mode).seats.length <= 2) return fallback;
    return getFaction(seatFaction(state, team)).palette.primary;
  };

  const resize = (): void => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const draw = (): void => {
    if (!context || !dirty) return;
    dirty = false;
    const w = canvas.width;
    const hgt = canvas.height;
    const pad = w * 0.06;
    const mw = w - pad * 2;
    const mh = hgt - pad * 2;
    const at = (u: number, v: number): { x: number; y: number } => {
      const p = normalizedToMinimap(u, v, mw, mh);
      return { x: p.x + pad, y: p.y + pad };
    };
    context.clearRect(0, 0, w, hgt);

    const corners = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
    context.beginPath();
    corners.forEach((c, i) => (i ? context.lineTo(c.x, c.y) : context.moveTo(c.x, c.y)));
    context.closePath();
    context.fillStyle = '#d3c4a3';
    context.fill();
    context.lineWidth = w * 0.012;
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.stroke();

    const objective = at(0.5, 0.5);
    context.fillStyle = '#f2b8bd';
    context.fillRect(objective.x - w * 0.04, objective.y - w * 0.03, w * 0.08, w * 0.06);

    for (const point of snapshot.points) {
      const p = at(point.u, point.v);
      context.beginPath();
      context.arc(p.x, p.y, w * 0.035, 0, Math.PI * 2);
      context.fillStyle = point.owner ? colorOf(point.owner, '#2f5fd0') : '#f4f6fb';
      context.fill();
      context.lineWidth = w * 0.01;
      context.strokeStyle = '#0c1220';
      context.stroke();
    }

    for (const unit of snapshot.units) {
      const p = at(unit.u, unit.v);
      context.beginPath();
      context.arc(p.x, p.y, w * 0.022, 0, Math.PI * 2);
      context.fillStyle = colorOf(unit.team, '#4f7df0');
      context.fill();
    }

    // Recolectables: rombo dorado (con borde blanco si alguien lo lleva).
    for (const relic of snapshot.relics ?? []) {
      const p = at(relic.u, relic.v);
      const r = w * 0.038;
      context.beginPath();
      context.moveTo(p.x, p.y - r);
      context.lineTo(p.x + r, p.y);
      context.lineTo(p.x, p.y + r);
      context.lineTo(p.x - r, p.y);
      context.closePath();
      context.fillStyle = '#f6c445';
      context.fill();
      context.lineWidth = w * 0.012;
      context.strokeStyle = relic.carried ? '#ffffff' : '#0c1220';
      context.stroke();
    }

    const still = ctx.store.getState().preferences.reducedMotion;
    const pulse = still ? 0.4 : (performance.now() % 700) / 700;
    for (const ping of snapshot.pings) {
      const p = at(ping.u, ping.v);
      context.beginPath();
      context.arc(p.x, p.y, w * (0.04 + 0.07 * pulse), 0, Math.PI * 2);
      context.lineWidth = w * 0.016;
      context.strokeStyle = `rgba(255, 74, 64, ${(0.35 + 0.65 * ping.life) * (1 - pulse * 0.6)})`;
      context.stroke();
      context.beginPath();
      context.arc(p.x, p.y, w * 0.02, 0, Math.PI * 2);
      context.fillStyle = '#ff4a40';
      context.fill();
    }
    // Mientras haya pings, se redibuja cada cuadro para que el anillo lata.
    if (snapshot.pings.length && !still) dirty = true;

    if (snapshot.view.length === 4) {
      context.beginPath();
      snapshot.view.forEach((corner, i) => {
        const p = at(corner.u, corner.v);
        if (i) context.lineTo(p.x, p.y);
        else context.moveTo(p.x, p.y);
      });
      context.closePath();
      context.lineWidth = w * 0.014;
      context.strokeStyle = '#ffffff';
      context.stroke();
    }
  };

  const jump = (event: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const pad = rect.width * 0.06;
    const { u, v } = minimapToNormalized(event.clientX - rect.left - pad, event.clientY - rect.top - pad, rect.width - pad * 2, rect.height - pad * 2);
    if (u < -0.05 || v < -0.05 || u > 1.05 || v > 1.05) return;
    ctx.actions.jumpCamera(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)));
    el.classList.remove('is-pinged');
    void el.offsetWidth;
    el.classList.add('is-pinged');
  };
  canvas.addEventListener('pointerdown', jump);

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
