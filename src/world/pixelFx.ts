import type Phaser from 'phaser';
import { fontSafe } from '../core/fontSafe';
import { cellHeight, drawText, measureText } from '../ui/pixel/pixelFont';
import { rotateNearest } from '../ui/pixel/pixelTransform';
import { dotFrame, dotSizes, drawDotStrip, drawGlow, drawIsoRing, drawPaperStrip, drawSparkStrip, paperFrames, sparkFrame, sparkSizes } from './pixel/fxKitArt';
import { ink } from './pixel/factionLooks';
import { PixelCanvas } from './pixel/pixelCanvas';
import { pixelScale, registerCanvas, registerStrip } from './textureFactory';

/**
 * Kit de efectos que respeta la regla pixel: nada se estira ni gira libre. Un tamaño distinto es
 * otro cuadro dibujado, un giro es una textura girada por vecino más cercano en píxeles de arte,
 * y lo que se traza en vivo (haces, conos, medidores) cae en la grilla de 3 px.
 */

export const dotTexture = 'pxDot';
export const sparkTexture = 'pxSpark';
export const paperTexture = 'pxPaper';

export function registerPixelFx(scene: Phaser.Scene): void {
  registerStrip(scene, dotTexture, drawDotStrip(), 6, dotSizes.map(dotFrame));
  registerStrip(scene, sparkTexture, drawSparkStrip(), 7, sparkSizes.map((s) => `s${s}`));
  registerStrip(scene, paperTexture, drawPaperStrip(), 3, paperFrames);
}

type Particle = Phaser.GameObjects.Particles.Particle;

type ScaleOp = Phaser.Types.GameObjects.Particles.EmitterOpCustomUpdateConfig & {
  onEmit: (particle?: Particle) => number;
};

function setFrame(particle: Particle | undefined, name: string): void {
  const frame = particle?.texture?.get(name);
  if (frame && particle) particle.frame = frame;
}

/** Partícula que cambia de tamaño dibujado a lo largo de su vida (de `from` a `to` px de arte). */
export function sizeOverLife(texture: typeof dotTexture | typeof sparkTexture, from: number, to: number): ScaleOp {
  const name = texture === dotTexture ? dotFrame : sparkFrame;
  const at = (t: number): string => name(from + (to - from) * t);
  return {
    onEmit: (p) => {
      setFrame(p, at(0));
      return pixelScale;
    },
    onUpdate: (p, _key, t) => {
      setFrame(p, at(t));
      return pixelScale;
    },
  };
}

/** Papelito que da vueltas: cambia de cuadro (de frente, de canto, acostado) en vez de girar. */
export function paperSpin(turns: number): ScaleOp {
  const phase = new WeakMap<Particle, number>();
  const frameAt = (p: Particle | undefined, t: number): string => paperFrames[Math.floor(((p && phase.get(p)) ?? 0) + t * turns * paperFrames.length) % paperFrames.length];
  return {
    onEmit: (p) => {
      if (p) phase.set(p, Math.floor(Math.random() * paperFrames.length));
      setFrame(p, frameAt(p, 0));
      return pixelScale;
    },
    onUpdate: (p, _key, t) => {
      setFrame(p, frameAt(p, t));
      return pixelScale;
    },
  };
}

// ——— Anillos ———

/** Textura de anillo isométrico de radio `rx` (px de arte), creada la primera vez que se pide. */
/** Textura dibujada una sola vez y guardada por clave. */
export function cachedCanvas(scene: Phaser.Scene, key: string, draw: () => PixelCanvas): string {
  if (!scene.textures.exists(key)) registerCanvas(scene, key, draw());
  return key;
}

/** Halo con borde tramado de radio r px de arte (brillo sin degradé ni mezcla aditiva). */
export function glowKey(scene: Phaser.Scene, radius: number): string {
  const r = Math.max(2, Math.round(radius));
  return cachedCanvas(scene, `pxGlow:${r}`, () => drawGlow(r));
}

export function ringKey(scene: Phaser.Scene, rx: number): string {
  const r = Math.max(2, Math.round(rx));
  const key = `pxRing:${r}`;
  if (!scene.textures.exists(key)) registerCanvas(scene, key, drawIsoRing(r));
  return key;
}

export interface RingOptions {
  /** Radio horizontal en px de arte, al empezar y al terminar. */
  from: number;
  to: number;
  duration: number;
  color: number;
  depth: number;
  alpha?: number;
  /** Se apaga de a escalones mientras crece (por defecto sí). */
  fade?: boolean;
  ease?: string;
  delay?: number;
  /** -1: late para siempre (el dueño lo destruye). */
  repeat?: number;
}

/** Onda que se abre de a radios enteros: cada paso es un anillo dibujado, nunca uno estirado. */
export function pixelRing(scene: Phaser.Scene, x: number, y: number, o: RingOptions): Phaser.GameObjects.Image {
  const base = o.alpha ?? 1;
  const ring = scene.add.image(x, y, ringKey(scene, o.from)).setTint(o.color).setDepth(o.depth).setScale(pixelScale).setAlpha(base);
  const tween = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: o.duration,
    ease: o.ease ?? 'Cubic.easeOut',
    delay: o.delay ?? 0,
    repeat: o.repeat ?? 0,
    onUpdate: (tween) => {
      if (!ring.active) return;
      const t = tween.getValue() ?? 0;
      ring.setTexture(ringKey(scene, o.from + (o.to - o.from) * t));
      if (o.fade !== false) ring.setAlpha(base * steppedFade(t));
    },
    onComplete: () => ring.destroy(),
  });
  ring.once('destroy', () => tween.stop());
  return ring;
}

/** Desvanecido en 4 escalones (como las paletas viejas), no en degradé continuo. */
export const steppedFade = (t: number): number => Math.max(0, 1 - Math.floor(t * 4) / 4);

// ——— Saltos y apariciones ———

/**
 * Salto de `art` px de arte sobre el lugar actual y vuelta a apoyar, siempre en píxeles enteros.
 * Reemplaza a las apariciones que crecían desde chico (pop de escala).
 */
export function pixelHop(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform, art = 3, duration = 220, delay = 0): Phaser.Tweens.Tween {
  const baseY = target.y;
  return scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    delay,
    onUpdate: (tween) => {
      const t = tween.getValue() ?? 0;
      target.y = baseY - Math.round(Math.sin(t * Math.PI) * art) * pixelScale;
    },
    onComplete: () => {
      target.y = baseY;
    },
  });
}

/** Sube o baja de a píxel de arte desde donde está: los iconos que flotan y se van. */
export function pixelRise(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.AlphaSingle, art: number, duration: number, delay = 0, onComplete?: () => void): Phaser.Tweens.Tween {
  const baseY = target.y;
  return scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    delay,
    ease: 'Cubic.easeOut',
    onUpdate: (tween) => {
      const t = tween.getValue() ?? 0;
      target.y = baseY - Math.round(t * art) * pixelScale;
      target.setAlpha(steppedFade(t));
    },
    onComplete: () => onComplete?.(),
  });
}

// ——— Giros en píxeles de arte ———

/** Lee los píxeles de un cuadro de una textura ya cargada. */
function framePixels(scene: Phaser.Scene, key: string, frame?: string | number): PixelCanvas | null {
  const f = scene.textures.getFrame(key, frame);
  if (!f) return null;
  const canvas = document.createElement('canvas');
  canvas.width = f.cutWidth;
  canvas.height = f.cutHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
  const pc = new PixelCanvas(f.cutWidth, f.cutHeight);
  pc.data.set(ctx.getImageData(0, 0, f.cutWidth, f.cutHeight).data);
  return pc;
}

/**
 * Textura girada `degrees` alrededor del punto `pivot` (px del cuadro; por defecto el centro),
 * por vecino más cercano: escalonada y nítida. Queda con el pivote en su centro, así el que la usa
 * pone origin 0.5 y la ubica en el mismo punto de mundo que el pivote.
 */
export function rotatedTexture(scene: Phaser.Scene, key: string, frame: string | number | undefined, degrees: number, pivot?: { x: number; y: number }): string {
  const deg = Math.round(degrees);
  const out = `${key}:${frame ?? ''}@${deg}:${pivot ? `${pivot.x},${pivot.y}` : 'c'}`;
  if (scene.textures.exists(out)) return out;
  const src = framePixels(scene, key, frame);
  if (!src) return key;
  const p = pivot ?? { x: src.width / 2, y: src.height / 2 };
  // Lienzo con el pivote en el centro, del radio que alcanza la esquina más lejana.
  const reach = Math.ceil(Math.max(Math.hypot(p.x, p.y), Math.hypot(src.width - p.x, p.y), Math.hypot(p.x, src.height - p.y), Math.hypot(src.width - p.x, src.height - p.y)));
  const side = reach * 2;
  const padded = new PixelCanvas(side, side).stamp(src, Math.round(reach - p.x), Math.round(reach - p.y));
  const turned = new PixelCanvas(side, side);
  rotateNearest(padded, turned, (deg * Math.PI) / 180, 1);
  registerCanvas(scene, out, turned);
  return out;
}

export interface StepTurn {
  key: string;
  frame?: string | number;
  from: number;
  to: number;
  /** Cuántos dibujos intermedios (más pasos, más suave; siempre escalonado). */
  steps: number;
  duration: number;
  pivot?: { x: number; y: number };
  ease?: string;
  delay?: number;
  yoyo?: boolean;
  repeat?: number;
  onComplete?: () => void;
}

/** Gira una imagen de a pasos con texturas giradas en arte (cada paso es un dibujo nítido). */
export function stepTurn(scene: Phaser.Scene, image: Phaser.GameObjects.Image, o: StepTurn): Phaser.Tweens.Tween {
  const angleAt = (t: number): number => o.from + Math.round(t * o.steps) * ((o.to - o.from) / o.steps);
  const apply = (deg: number): void => {
    if (!image.active) return;
    if (deg === 0 && !o.pivot) image.setTexture(o.key, o.frame);
    else image.setTexture(rotatedTexture(scene, o.key, o.frame, deg, o.pivot)).setOrigin(0.5, 0.5);
  };
  apply(o.from);
  return scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: o.duration,
    ease: o.ease ?? 'Quad.easeIn',
    delay: o.delay ?? 0,
    yoyo: o.yoyo ?? false,
    repeat: o.repeat ?? 0,
    onUpdate: (tween) => apply(angleAt(tween.getValue() ?? 0)),
    onComplete: () => {
      apply(o.yoyo ? o.from : o.to);
      o.onComplete?.();
    },
  });
}

/** Ángulo redondeado a una de `count` direcciones (proyectiles que miran hacia donde van). */
export const snapAngle = (radians: number, count = 16): number => Math.round(((radians * 180) / Math.PI) / (360 / count)) * (360 / count);

// ——— Texto ———

let textSerial = 0;

/** Texto con la letra bitmap del juego, con contorno de tinta, como textura propia. */
export function pixelTextImage(scene: Phaser.Scene, x: number, y: number, text: string, color: number): Phaser.GameObjects.Image {
  const safe = fontSafe(text);
  const width = measureText(safe, { bold: true }) + 2;
  const pc = new PixelCanvas(width, cellHeight + 2);
  drawText(safe, 1, 1, (px, py) => pc.set(px, py, color), { bold: true });
  pc.outline(ink);
  textSerial += 1;
  const key = `pxText:${textSerial}`;
  registerCanvas(scene, key, pc);
  const image = scene.add.image(x, y, key).setScale(pixelScale);
  image.once('destroy', () => scene.textures.exists(key) && scene.textures.remove(key));
  return image;
}

// ——— Trazos en la grilla ———

/**
 * Lápiz que pinta celdas de 3×3 sobre un Graphics: líneas, arcos, elipses y polígonos caen en la
 * grilla de píxeles de arte del mundo, nunca con bordes suaves ni grosores sueltos.
 */
export class PixelPen {
  constructor(private readonly g: Phaser.GameObjects.Graphics) {}

  private cell(ax: number, ay: number): void {
    this.g.fillRect(ax * pixelScale, ay * pixelScale, pixelScale, pixelScale);
  }

  color(color: number, alpha = 1): this {
    this.g.fillStyle(color, alpha);
    return this;
  }

  clear(): this {
    this.g.clear();
    return this;
  }

  /** Línea de Bresenham entre dos puntos del mundo. */
  line(x0: number, y0: number, x1: number, y1: number): this {
    let ax = Math.round(x0 / pixelScale);
    let ay = Math.round(y0 / pixelScale);
    const bx = Math.round(x1 / pixelScale);
    const by = Math.round(y1 / pixelScale);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.cell(ax, ay);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ax += sx;
      }
      if (e2 <= dx) {
        err += dx;
        ay += sy;
      }
    }
    return this;
  }

  /** Arco de radio r (mundo) entre dos ángulos, con achatado vertical opcional. */
  arc(cx: number, cy: number, r: number, from: number, to: number, squash = 1): this {
    const steps = Math.max(8, Math.ceil((Math.abs(to - from) * r) / pixelScale));
    const seen = new Set<string>();
    for (let i = 0; i <= steps; i += 1) {
      const a = from + ((to - from) * i) / steps;
      const ax = Math.round((cx + Math.cos(a) * r) / pixelScale);
      const ay = Math.round((cy + Math.sin(a) * r * squash) / pixelScale);
      const key = `${ax},${ay}`;
      if (seen.has(key)) continue;
      seen.add(key);
      this.cell(ax, ay);
    }
    return this;
  }

  /** Polígono relleno por filas (pertenencia por el centro de cada celda). */
  polygon(points: { x: number; y: number }[]): this {
    const pts = points.map((p) => ({ x: p.x / pixelScale, y: p.y / pixelScale }));
    const ys = pts.map((p) => p.y);
    for (let ay = Math.floor(Math.min(...ys)); ay <= Math.ceil(Math.max(...ys)); ay += 1) {
      const yc = ay + 0.5;
      const xs: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
        const a = pts[i];
        const b = pts[j];
        if (a.y > yc !== b.y > yc) xs.push(a.x + ((yc - a.y) * (b.x - a.x)) / (b.y - a.y));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let ax = Math.round(xs[k]); ax < Math.round(xs[k + 1]); ax += 1) this.cell(ax, ay);
      }
    }
    return this;
  }

  /** Elipse rellena (o solo el borde) con centro y radios en mundo. */
  ellipse(cx: number, cy: number, rx: number, ry: number, filled = true): this {
    const acx = cx / pixelScale;
    const acy = cy / pixelScale;
    const arx = Math.max(1, rx / pixelScale);
    const ary = Math.max(1, ry / pixelScale);
    const inside = (x: number, y: number): boolean => ((x + 0.5 - acx) / arx) ** 2 + ((y + 0.5 - acy) / ary) ** 2 <= 1;
    for (let ay = Math.floor(acy - ary); ay <= Math.ceil(acy + ary); ay += 1) {
      for (let ax = Math.floor(acx - arx); ax <= Math.ceil(acx + arx); ax += 1) {
        if (!inside(ax, ay)) continue;
        if (!filled && inside(ax - 1, ay) && inside(ax + 1, ay) && inside(ax, ay - 1) && inside(ax, ay + 1)) continue;
        this.cell(ax, ay);
      }
    }
    return this;
  }

  /** Rectángulo (mundo) ajustado a la grilla. */
  rect(x: number, y: number, w: number, h: number): this {
    const ax = Math.round(x / pixelScale);
    const ay = Math.round(y / pixelScale);
    this.g.fillRect(ax * pixelScale, ay * pixelScale, Math.max(1, Math.round(w / pixelScale)) * pixelScale, Math.max(1, Math.round(h / pixelScale)) * pixelScale);
    return this;
  }
}
