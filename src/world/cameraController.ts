import Phaser from 'phaser';
import { approach, clampToMap, dragOvershoot, fitZoom, inertiaFactor, mapMargin, type Projection } from './cameraBounds';
import { clamp, gridToWorld, mapWorldBounds, worldToGrid } from './isoMath';
import { fingerPair, isTwoFingerTap, twistDirection, type FingerPair } from './touchGestures';
import { nearestZoomLevel, scrollToKeep, settleZoomAfterPinch, worldAt, zoomLevels } from './zoomMath';

export interface CameraInput {
  /** Vector del joystick virtual en -1..1. */
  joystick(): { x: number; y: number };
  /** Mientras se dibuja una caja de selección no se panea. */
  isBoxing(): boolean;
  /** Dos dedos que giran: el mundo gira un cuarto para el mismo lado. */
  twist?(direction: 1 | -1): void;
  /** Toque corto con dos dedos. */
  twoFingerTap?(): void;
  /** El zoom pasó a otro escalón durante un pellizco (para que se sienta). */
  zoomNotch?(): void;
}

/** Tamaño del mapa en casillas, para los límites. */
export interface CameraMap {
  cols: number;
  rows: number;
}

const dragThreshold = 8;
const panSpeed = 900; // px/s a zoom 1
const edgeSize = 14;
/** El zoom llega al 90% del camino en ~175 ms, a cualquier cantidad de cuadros por segundo. */
const zoomTau = 0.075;
/** Resorte que devuelve la cámara adentro del mapa. */
const boundsTau = 0.12;

const projection: Projection = { toGrid: worldToGrid, toWorld: gridToWorld };

interface Pinch {
  startZoom: number;
  distance: number;
  mid: { x: number; y: number };
  /** Cómo apoyaron los dedos: de ahí se mide el giro. */
  origin: FingerPair;
  startedAt: number;
  /** Cuánto se movió el medio de los dedos y cuánto se abrieron, para saber si fue solo un toque. */
  travel: number;
  /** Escalón de zoom por el que va el gesto. */
  level: number;
}

/** Punto de pantalla que tiene que quedar quieto mientras cambia el zoom. */
interface ZoomAnchor {
  screenX: number;
  screenY: number;
  worldX: number;
  worldY: number;
}

/**
 * Cámara RTS: paneo con dedo o botón del medio (con inercia), bordes de pantalla,
 * rueda (hacia el puntero), teclas + y -, y dos dedos: pellizcar acerca (se acomoda a escalas
 * enteras), girarlos gira el mundo y un toque corto avisa a la escena.
 * El centro nunca se va del rombo del mapa: si un gesto lo pasa, vuelve con un resorte.
 */
export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private targetZoom: number;
  private minZoom: number = zoomLevels[0];
  private velocity = new Phaser.Math.Vector2();
  private dragStart: { x: number; y: number } | null = null;
  private lastDrag: { x: number; y: number; t: number } | null = null;
  private dragged = false;
  private pinch: Pinch | null = null;
  private anchor: ZoomAnchor | null = null;
  /** Mientras gira el mundo, la cámara no responde. */
  private locked = false;
  private readonly keys?: Record<'up' | 'down' | 'left' | 'right' | 'plus' | 'minus' | 'numPlus' | 'numMinus', Phaser.Input.Keyboard.Key>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly input: CameraInput,
    initialZoom: number,
    private readonly map: CameraMap,
  ) {
    this.camera = scene.cameras.main;
    this.targetZoom = nearestZoomLevel(initialZoom);
    this.refreshMinZoom();
    this.camera.setZoom(this.targetZoom);

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      const codes = Phaser.Input.Keyboard.KeyCodes;
      this.keys = keyboard.addKeys(
        { up: codes.UP, down: codes.DOWN, left: codes.LEFT, right: codes.RIGHT, plus: codes.PLUS, minus: codes.MINUS, numPlus: codes.NUMPAD_ADD, numMinus: codes.NUMPAD_SUBTRACT },
        false,
      ) as CameraController['keys'];
      [this.keys?.plus, this.keys?.numPlus].forEach((key) => key?.on('down', () => this.stepZoom(1)));
      [this.keys?.minus, this.keys?.numMinus].forEach((key) => key?.on('down', () => this.stepZoom(-1)));
    }

    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
    // Con mouse se puede soltar encima de un botón del HUD: también termina el arrastre.
    scene.input.on('pointerupoutside', this.onPointerUp, this);
    scene.input.on('wheel', this.onWheel, this);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.refreshMinZoom, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, this.refreshMinZoom, this));
  }

  /** true si el último gesto fue un arrastre (para no seleccionar al soltar). */
  wasDrag(): boolean {
    return this.dragged;
  }

  panTo(x: number, y: number, duration = 600): void {
    this.velocity.set(0, 0);
    const inside = clampToMap(x, y, this.map.cols, this.map.rows, mapMargin, projection);
    this.camera.pan(inside.x, inside.y, duration, 'Cubic.easeInOut');
  }

  /** Centra al instante (sin paneo), por ejemplo después de girar el mundo. */
  jumpTo(x: number, y: number): void {
    this.velocity.set(0, 0);
    this.anchor = null;
    this.camera.panEffect.reset();
    this.camera.centerOn(x, y);
  }

  /** Va pegada a un punto (barrido del minimapa), sin salirse del mapa. */
  followTo(x: number, y: number): void {
    const inside = clampToMap(x, y, this.map.cols, this.map.rows, mapMargin, projection);
    this.jumpTo(inside.x, inside.y);
  }

  /** Mientras gira el mundo la cámara no responde a gestos ni teclas. */
  setLocked(locked: boolean): void {
    this.locked = locked;
    this.velocity.set(0, 0);
    this.dragStart = null;
    this.pinch = null;
    this.anchor = null;
  }

  update(deltaMs: number): void {
    const dt = Math.min(0.1, deltaMs / 1000);
    if (this.locked) return;
    const step = (panSpeed * dt) / this.camera.zoom;
    const stick = this.input.joystick();
    let dx = stick.x;
    let dy = stick.y;
    if (this.keys) {
      if (this.keys.left.isDown) dx -= 1;
      if (this.keys.right.isDown) dx += 1;
      if (this.keys.up.isDown) dy -= 1;
      if (this.keys.down.isDown) dy += 1;
    }
    const edge = this.edgeScroll();
    dx += edge.x;
    dy += edge.y;
    if (dx !== 0 || dy !== 0) {
      const length = Math.min(1, Math.hypot(dx, dy)) / (Math.hypot(dx, dy) || 1);
      this.camera.scrollX += dx * length * step;
      this.camera.scrollY += dy * length * step;
    }

    if (!this.dragStart && this.velocity.lengthSq() > 0.01) {
      this.camera.scrollX -= (this.velocity.x * dt) / this.camera.zoom;
      this.camera.scrollY -= (this.velocity.y * dt) / this.camera.zoom;
      this.velocity.scale(inertiaFactor(dt));
    }

    if (!this.pinch) this.updateZoom(dt);
    this.keepInsideMap(dt);
  }

  // ── Zoom ────────────────────────────────────────────────────────────

  private updateZoom(dt: number): void {
    const current = this.camera.zoom;
    if (current === this.targetZoom) {
      this.anchor = null;
      return;
    }
    const next = approach(current, this.targetZoom, dt, zoomTau);
    const zoom = Math.abs(next - this.targetZoom) < 0.002 ? this.targetZoom : next;
    this.camera.setZoom(zoom);
    if (this.anchor) {
      const { width, height } = this.camera;
      this.camera.setScroll(scrollToKeep(this.anchor.worldX, this.anchor.screenX, width, zoom), scrollToKeep(this.anchor.worldY, this.anchor.screenY, height, zoom));
    }
  }

  /** Un nivel más cerca (+1) o más lejos (-1); con punto de pantalla, ese punto queda quieto. */
  private stepZoom(direction: 1 | -1, screen?: { x: number; y: number }): void {
    if (this.locked) return;
    const levels = zoomLevels.filter((level) => level >= this.minZoom);
    const index = levels.indexOf(nearestZoomLevel(Math.max(this.minZoom, this.targetZoom)));
    const next = levels[clamp(index + direction, 0, levels.length - 1)];
    if (next === this.targetZoom) return;
    this.targetZoom = next;
    this.anchor = screen ? this.anchorAt(screen) : null;
  }

  private anchorAt(screen: { x: number; y: number }): ZoomAnchor {
    const { width, height } = this.camera;
    return {
      screenX: screen.x,
      screenY: screen.y,
      worldX: worldAt(this.camera.scrollX, screen.x, width, this.camera.zoom),
      worldY: worldAt(this.camera.scrollY, screen.y, height, this.camera.zoom),
    };
  }

  private onWheel(pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number): void {
    this.stepZoom(dy > 0 ? -1 : 1, { x: pointer.x, y: pointer.y });
  }

  /** El zoom más lejano es el que muestra el mapa entero: así nunca queda chiquito en un rincón. */
  private refreshMinZoom(): void {
    const bounds = mapWorldBounds(this.map.cols, this.map.rows);
    this.minZoom = fitZoom(this.scene.scale.width, this.scene.scale.height, bounds.width, bounds.height);
    if (this.targetZoom < this.minZoom) this.targetZoom = this.minZoom;
  }

  // ── Límites ─────────────────────────────────────────────────────────

  /** Centro de cámara dentro del rombo: tope duro si se pasa mucho, resorte suave al soltar. */
  private keepInsideMap(dt: number): void {
    if (this.camera.panEffect.isRunning) return;
    const { cols, rows } = this.map;
    const mid = this.camera.midPoint;
    const hard = clampToMap(mid.x, mid.y, cols, rows, mapMargin + dragOvershoot, projection);
    if (!hard.inside) this.camera.centerOn(hard.x, hard.y);
    if (this.dragStart || this.pinch) return;
    const now = this.camera.midPoint;
    const soft = clampToMap(now.x, now.y, cols, rows, mapMargin, projection);
    if (soft.inside) return;
    this.velocity.set(0, 0);
    this.camera.centerOn(approach(now.x, soft.x, dt, boundsTau), approach(now.y, soft.y, dt, boundsTau));
  }

  // ── Arrastre y pinch ────────────────────────────────────────────────

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.locked || pointer.downElement !== this.scene.game.canvas) return;
    this.dragged = false;
    this.velocity.set(0, 0);
    if (this.isPinching()) {
      this.startPinch();
      return;
    }
    // Con mouse, el arrastre izquierdo es la caja de selección: solo panea el botón del medio.
    if (!pointer.wasTouch && !pointer.middleButtonDown()) return;
    this.dragStart = { x: pointer.x, y: pointer.y };
    this.lastDrag = { x: pointer.x, y: pointer.y, t: pointer.time };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.locked) return;
    if (this.isPinching()) {
      if (!this.pinch) this.startPinch();
      this.movePinch();
      return;
    }
    if (!pointer.isDown || !this.dragStart || !this.lastDrag) return;
    if (this.input.isBoxing()) {
      this.dragStart = null;
      this.velocity.set(0, 0);
      return;
    }
    if (!this.dragged && Phaser.Math.Distance.Between(this.dragStart.x, this.dragStart.y, pointer.x, pointer.y) < dragThreshold) return;
    this.dragged = true;
    this.anchor = null;
    const dx = pointer.x - this.lastDrag.x;
    const dy = pointer.y - this.lastDrag.y;
    const dt = Math.max(1, pointer.time - this.lastDrag.t) / 1000;
    this.camera.scrollX -= dx / this.camera.zoom;
    this.camera.scrollY -= dy / this.camera.zoom;
    this.velocity.set(dx / dt, dy / dt);
    this.lastDrag = { x: pointer.x, y: pointer.y, t: pointer.time };
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.pinch && !this.isPinching()) {
      this.endPinch(pointer);
      return;
    }
    this.dragStart = null;
    const stale = !this.lastDrag || pointer.time - this.lastDrag.t > 80;
    if (!this.dragged || stale) this.velocity.set(0, 0);
    this.velocity.limit(2400);
  }

  /** Mouse cerca del borde del canvas (y no sobre el HUD): la cámara se desliza hacia ese lado. */
  private edgeScroll(): { x: number; y: number } {
    const pointer = this.scene.input.activePointer;
    // Sin un solo evento (partida empezada con Enter) el puntero dice 0,0: eso no es un borde.
    if (!pointer.event || pointer.wasTouch || pointer.isDown || !this.scene.input.isOver) return { x: 0, y: 0 };
    const { width, height } = this.scene.scale;
    const x = pointer.x < edgeSize ? -1 : pointer.x > width - edgeSize ? 1 : 0;
    const y = pointer.y < edgeSize ? -1 : pointer.y > height - edgeSize ? 1 : 0;
    return { x, y };
  }

  private startPinch(): void {
    this.dragStart = null;
    this.lastDrag = null;
    this.anchor = null;
    this.velocity.set(0, 0);
    this.camera.panEffect.reset();
    const { distance, mid, origin } = this.fingers();
    const { pointer1, pointer2 } = this.scene.input;
    this.pinch = { startZoom: this.camera.zoom, distance: Math.max(1, distance), mid, origin, startedAt: Math.max(pointer1.downTime, pointer2.downTime), travel: 0, level: nearestZoomLevel(this.camera.zoom) };
  }

  /** Zoom libre mientras dura el gesto: el punto del mapa entre los dedos queda debajo de ellos. */
  private movePinch(): void {
    if (!this.pinch) return;
    const { distance, mid, origin } = this.fingers();
    const turn = twistDirection(this.pinch.origin, origin);
    if (turn && this.input.twist) {
      // El giro del mundo agarra la cámara; si los dedos siguen girando, viene otro cuarto.
      this.pinch.origin = origin;
      this.input.twist(turn);
      return;
    }
    this.pinch.travel += Math.hypot(mid.x - this.pinch.mid.x, mid.y - this.pinch.mid.y) + Math.abs(distance - this.pinch.distance);
    const { width, height } = this.camera;
    const zoom = this.camera.zoom;
    const anchorX = worldAt(this.camera.scrollX, this.pinch.mid.x, width, zoom);
    const anchorY = worldAt(this.camera.scrollY, this.pinch.mid.y, height, zoom);
    const max = zoomLevels[zoomLevels.length - 1];
    const next = clamp(zoom * (Math.max(1, distance) / this.pinch.distance), this.minZoom * 0.85, max);
    this.camera.setZoom(next);
    this.camera.setScroll(scrollToKeep(anchorX, mid.x, width, next), scrollToKeep(anchorY, mid.y, height, next));
    this.targetZoom = next;
    this.pinch.distance = Math.max(1, distance);
    this.pinch.mid = mid;
    const level = nearestZoomLevel(next);
    if (level !== this.pinch.level) this.input.zoomNotch?.();
    this.pinch.level = level;
    this.dragged = true;
  }

  /** Al soltar se acomoda (suave, sobre los dedos) a un zoom entero; el dedo que queda sigue arrastrando. */
  private endPinch(lifted: Phaser.Input.Pointer): void {
    if (!this.pinch) return;
    const { mid, startedAt, travel } = this.pinch;
    if (isTwoFingerTap(lifted.upTime - startedAt, travel)) this.input.twoFingerTap?.();
    this.targetZoom = Math.max(this.minZoom, settleZoomAfterPinch(this.pinch.startZoom, this.camera.zoom));
    this.anchor = this.anchorAt(mid);
    this.pinch = null;
    this.velocity.set(0, 0);
    const input = this.scene.input;
    const rest = [input.pointer1, input.pointer2].find((pointer) => pointer.isDown);
    this.dragStart = rest ? { x: rest.x, y: rest.y } : null;
    this.lastDrag = rest ? { x: rest.x, y: rest.y, t: rest.time } : null;
  }

  private isPinching(): boolean {
    return this.scene.input.pointer1.isDown && this.scene.input.pointer2.isDown;
  }

  private fingers(): { distance: number; mid: { x: number; y: number }; origin: FingerPair } {
    const a = this.scene.input.pointer1;
    const b = this.scene.input.pointer2;
    const origin = fingerPair(a, b);
    return { distance: origin.distance, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, origin };
  }
}
