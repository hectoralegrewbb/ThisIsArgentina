import type { MinimapSnapshot } from '../../core/gameState';
import { minimapToNormalized, normalizedToMinimap } from '../../world/isoMath';
import { h } from '../dom';
import type { HudComponent, HudContext } from './context';

/** Minimapa táctil: rombo del mapa, puntos, unidades y lo que ve la cámara. Tocar = saltar ahí. */
export function createMinimap(ctx: HudContext): HudComponent {
  const canvas = h('canvas', { class: 'minimap__canvas', 'aria-hidden': 'true' });
  const el = h('section', { class: 'hud__minimap minimap', 'aria-label': 'Minimapa. Tocá para mover la cámara' }, [canvas]);
  const context = canvas.getContext('2d');
  let dirty = true;
  let snapshot: MinimapSnapshot = ctx.store.getState().minimap;
  const playerColor = ctx.faction.palette.primary;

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
      context.fillStyle = point.owner === 'player' ? playerColor : point.owner === 'enemy' ? '#2f5fd0' : '#f4f6fb';
      context.fill();
      context.lineWidth = w * 0.01;
      context.strokeStyle = '#0c1220';
      context.stroke();
    }

    for (const unit of snapshot.units) {
      const p = at(unit.u, unit.v);
      context.beginPath();
      context.arc(p.x, p.y, w * 0.022, 0, Math.PI * 2);
      context.fillStyle = unit.team === 'player' ? playerColor : '#4f7df0';
      context.fill();
    }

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

  const unsub = ctx.store.select(
    (s) => s.minimap,
    (value) => {
      snapshot = value;
      dirty = true;
    },
  );

  return {
    el,
    update: draw,
    destroy: () => {
      unsub();
      observer.disconnect();
    },
  };
}
