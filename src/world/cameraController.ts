import Phaser from 'phaser';
import { clamp } from './isoMath';

export interface CameraInput {
  /** Vector del joystick virtual en -1..1. */
  joystick(): { x: number; y: number };
}

const minZoom = 0.45;
const maxZoom = 1.7;
const dragThreshold = 8;
const panSpeed = 900; // px/s a zoom 1
const inertiaDecay = 0.9;

/**
 * Cámara RTS: arrastre con inercia, rueda, pinch, teclado y joystick.
 * Cualquier gesto que supere el umbral cuenta como arrastre y no selecciona unidades.
 */
export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private targetZoom: number;
  private velocity = new Phaser.Math.Vector2();
  private dragStart: { x: number; y: number } | null = null;
  private lastDrag: { x: number; y: number; t: number } | null = null;
  private dragged = false;
  private pinchDistance: number | null = null;
  private readonly keys?: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly input: CameraInput,
    initialZoom: number,
  ) {
    this.camera = scene.cameras.main;
    this.targetZoom = initialZoom;
    this.camera.setZoom(initialZoom);

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      const codes = Phaser.Input.Keyboard.KeyCodes;
      this.keys = keyboard.addKeys(
        { up: codes.UP, down: codes.DOWN, left: codes.LEFT, right: codes.RIGHT, w: codes.W, a: codes.A, s: codes.S, d: codes.D },
        false,
      ) as CameraController['keys'];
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
      if (this.keys.left.isDown || this.keys.a.isDown) dx -= 1;
      if (this.keys.right.isDown || this.keys.d.isDown) dx += 1;
      if (this.keys.up.isDown || this.keys.w.isDown) dy -= 1;
      if (this.keys.down.isDown || this.keys.s.isDown) dy += 1;
    }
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

    const zoom = Phaser.Math.Linear(this.camera.zoom, this.targetZoom, 0.18);
    this.camera.setZoom(Math.abs(zoom - this.targetZoom) < 0.001 ? this.targetZoom : zoom);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.downElement !== this.scene.game.canvas) return;
    this.dragged = false;
    this.velocity.set(0, 0);
    if (this.isPinching()) {
      this.dragStart = null;
      this.pinchDistance = this.currentPinchDistance();
      return;
    }
    this.dragStart = { x: pointer.x, y: pointer.y };
    this.lastDrag = { x: pointer.x, y: pointer.y, t: pointer.time };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.isPinching()) {
      const distance = this.currentPinchDistance();
      if (this.pinchDistance) this.setTargetZoom(this.targetZoom * (distance / this.pinchDistance));
      this.pinchDistance = distance;
      this.dragged = true;
      return;
    }
    if (!pointer.isDown || !this.dragStart || !this.lastDrag) return;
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
    if (!this.isPinching()) this.pinchDistance = null;
    this.dragStart = null;
    const stale = !this.lastDrag || pointer.time - this.lastDrag.t > 80;
    if (!this.dragged || stale) this.velocity.set(0, 0);
    this.velocity.limit(2400);
  }

  private onWheel(_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number): void {
    this.setTargetZoom(this.targetZoom * (dy > 0 ? 0.9 : 1.1));
  }

  private setTargetZoom(zoom: number): void {
    this.targetZoom = clamp(zoom, minZoom, maxZoom);
  }

  private isPinching(): boolean {
    return this.scene.input.pointer1.isDown && this.scene.input.pointer2.isDown;
  }

  private currentPinchDistance(): number {
    const a = this.scene.input.pointer1;
    const b = this.scene.input.pointer2;
    return Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
  }
}
