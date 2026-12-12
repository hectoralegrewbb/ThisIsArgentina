import Phaser from 'phaser';
import { clamp } from './isoMath';
import { clampZoom, nearestZoomLevel, scrollToKeep, settleZoomAfterPinch, worldAt, zoomLevels } from './zoomMath';

export interface CameraInput {
  /** Vector del joystick virtual en -1..1. */
  joystick(): { x: number; y: number };
  /** Mientras se dibuja una caja de selección no se panea. */
  isBoxing(): boolean;
}

const dragThreshold = 8;
const panSpeed = 900; // px/s a zoom 1
const inertiaDecay = 0.9;
const edgeSize = 14;

interface Pinch {
  startZoom: number;
  distance: number;
  mid: { x: number; y: number };
}

/**
 * Cámara RTS: paneo con dedo o botón del medio (con inercia), bordes de pantalla,
 * rueda y pinch con zoom que se acomoda a escalas enteras, flechas y joystick.
 * El pinch acerca o aleja sobre el punto entre los dedos y también arrastra el mapa.
 */
export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private targetZoom: number;
  private velocity = new Phaser.Math.Vector2();
  private dragStart: { x: number; y: number } | null = null;
  private lastDrag: { x: number; y: number; t: number } | null = null;
  private dragged = false;
  private pinch: Pinch | null = null;
  private readonly keys?: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly input: CameraInput,
    initialZoom: number,
  ) {
    this.camera = scene.cameras.main;
    this.targetZoom = nearestZoomLevel(initialZoom);
    this.camera.setZoom(this.targetZoom);

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      const codes = Phaser.Input.Keyboard.KeyCodes;
      this.keys = keyboard.addKeys({ up: codes.UP, down: codes.DOWN, left: codes.LEFT, right: codes.RIGHT }, false) as CameraController['keys'];
    }

    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
    scene.input.on('wheel', this.onWheel, this);
  }

  /** true si el último gesto fue un arrastre (para no seleccionar al soltar). */
  wasDrag(): boolean {
    return this.dragged;
  }

  panTo(x: number, y: number, duration = 600): void {
    this.velocity.set(0, 0);
    this.camera.pan(x, y, duration, 'Cubic.easeInOut');
  }

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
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
      this.velocity.scale(inertiaDecay);
    }

    if (this.pinch) return;
    const zoom = Phaser.Math.Linear(this.camera.zoom, this.targetZoom, 0.18);
    this.camera.setZoom(Math.abs(zoom - this.targetZoom) < 0.001 ? this.targetZoom : zoom);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.downElement !== this.scene.game.canvas) return;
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
      this.endPinch();
      return;
    }
    this.dragStart = null;
    const stale = !this.lastDrag || pointer.time - this.lastDrag.t > 80;
    if (!this.dragged || stale) this.velocity.set(0, 0);
    this.velocity.limit(2400);
  }

  private onWheel(_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number): void {
    const index = zoomLevels.indexOf(nearestZoomLevel(this.targetZoom));
    const next = clamp(index + (dy > 0 ? -1 : 1), 0, zoomLevels.length - 1);
    this.targetZoom = zoomLevels[next];
  }

  /** Mouse cerca del borde del canvas (y no sobre el HUD): la cámara se desliza hacia ese lado. */
  private edgeScroll(): { x: number; y: number } {
    const pointer = this.scene.input.activePointer;
    if (pointer.wasTouch || pointer.isDown || !this.scene.input.isOver) return { x: 0, y: 0 };
    const { width, height } = this.scene.scale;
    const x = pointer.x < edgeSize ? -1 : pointer.x > width - edgeSize ? 1 : 0;
    const y = pointer.y < edgeSize ? -1 : pointer.y > height - edgeSize ? 1 : 0;
    return { x, y };
  }

  private startPinch(): void {
    this.dragStart = null;
    this.lastDrag = null;
    this.velocity.set(0, 0);
    this.camera.panEffect.reset();
    const { distance, mid } = this.fingers();
    this.pinch = { startZoom: this.camera.zoom, distance: Math.max(1, distance), mid };
  }

  /** Zoom libre mientras dura el gesto: el punto del mapa entre los dedos queda debajo de ellos. */
  private movePinch(): void {
    if (!this.pinch) return;
    const { distance, mid } = this.fingers();
    const { width, height } = this.camera;
    const zoom = this.camera.zoom;
    const anchorX = worldAt(this.camera.scrollX, this.pinch.mid.x, width, zoom);
    const anchorY = worldAt(this.camera.scrollY, this.pinch.mid.y, height, zoom);
    const next = clampZoom(zoom * (Math.max(1, distance) / this.pinch.distance));
    this.camera.setZoom(next);
    this.camera.setScroll(scrollToKeep(anchorX, mid.x, width, next), scrollToKeep(anchorY, mid.y, height, next));
    this.targetZoom = next;
    this.pinch.distance = Math.max(1, distance);
    this.pinch.mid = mid;
    this.dragged = true;
  }

  /** Al soltar se acomoda a un zoom entero; el dedo que queda sigue arrastrando el mapa. */
  private endPinch(): void {
    if (!this.pinch) return;
    this.targetZoom = settleZoomAfterPinch(this.pinch.startZoom, this.camera.zoom);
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

  private fingers(): { distance: number; mid: { x: number; y: number } } {
    const a = this.scene.input.pointer1;
    const b = this.scene.input.pointer2;
    return { distance: Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
}
