import Phaser from 'phaser';
import { rectFromPoints, type ScreenRect } from '../core/selection';
import type { WorldEntity } from './entity';
import { isFoeOfPlayer } from './teamTint';

/** Lo que el input de selección le pide a la escena, ya traducido a intenciones de RTS. */
export interface SelectionIntents {
  hasPendingOrder(): boolean;
  hasCommandable(): boolean;
  pick(worldX: number, worldY: number, slop: number): WorldEntity | undefined;
  selectUnit(unit: WorldEntity, additive: boolean): void;
  selectSameType(unit: WorldEntity): void;
  selectBox(rect: ScreenRect, additive: boolean): void;
  clearSelection(): void;
  /** Clic derecho o toque con tropas elegidas: mover o atacar según lo que haya debajo. */
  command(worldX: number, worldY: number, unit: WorldEntity | undefined): void;
  /** Completa la orden pendiente del HUD (mover, atacar, patrullar) en ese punto. */
  completePending(worldX: number, worldY: number, unit: WorldEntity | undefined): void;
  cancelPending(): void;
  longPressFeedback(): void;
  /** Táctil: ¿el botón Área está armado? El arrastre dibuja la caja sin esperar. */
  isAreaArmed(): boolean;
  disarmArea(): void;
  /** Modo "elegir dónde construir": el puntero mueve el fantasma y el toque lo coloca. */
  isPlacing(): boolean;
  placementMove(worldX: number, worldY: number): void;
  placementTap(worldX: number, worldY: number, touch: boolean): void;
  placementCancel(): void;
}

const dragThreshold = 8;
const longPressMs = 350;
const doubleTapMs = 320;
const touchSlop = 30;
const boxColor = 0x7dff8a;

/**
 * Mouse: arrastre izquierdo = caja, clic = elegir (Shift suma), doble clic = mismo tipo,
 * clic derecho = mover/atacar. Táctil: tocar elige u ordena, mantener 350 ms y arrastrar = caja.
 * El paneo (dedo o botón del medio) lo resuelve la cámara.
 */
export class SelectionInput {
  private readonly box: Phaser.GameObjects.Graphics;
  private start: { x: number; y: number } | null = null;
  private boxing = false;
  private moved = false;
  private touch = false;
  private longPress?: Phaser.Time.TimerEvent;
  private lastTap: { id: string; at: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly intents: SelectionIntents,
  ) {
    this.box = scene.add.graphics().setDepth(200000);
    scene.input.mouse?.disableContextMenu();
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
  }

  /** La cámara no panea mientras se dibuja una caja. */
  isBoxing(): boolean {
    return this.boxing;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.downElement !== this.scene.game.canvas) return;
    this.touch = pointer.wasTouch;
    if (this.isMultiTouch()) {
      this.reset();
      return;
    }
    if (!this.touch && pointer.rightButtonDown()) {
      if (this.intents.isPlacing()) this.intents.placementCancel();
      else if (this.intents.hasPendingOrder()) this.intents.cancelPending();
      else if (this.intents.hasCommandable()) this.intents.command(pointer.worldX, pointer.worldY, this.intents.pick(pointer.worldX, pointer.worldY, 0));
      return;
    }
    if (!this.touch && !pointer.leftButtonDown()) return;
    this.start = { x: pointer.x, y: pointer.y };
    this.moved = false;
    this.boxing = false;
    if (this.touch && this.intents.isAreaArmed()) {
      this.boxing = true;
      this.drawBox(pointer.x, pointer.y);
      return;
    }
    if (this.touch && !this.intents.isPlacing()) {
      this.longPress = this.scene.time.delayedCall(longPressMs, () => {
        if (!this.start || this.moved || this.isMultiTouch()) return;
        this.boxing = true;
        this.intents.longPressFeedback();
        this.drawBox(this.start.x, this.start.y);
      });
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown && !pointer.wasTouch && this.intents.isPlacing()) {
      this.intents.placementMove(pointer.worldX, pointer.worldY);
      return;
    }
    if (!this.start || !pointer.isDown) return;
    if (this.isMultiTouch()) {
      this.reset();
      return;
    }
    const far = Phaser.Math.Distance.Between(this.start.x, this.start.y, pointer.x, pointer.y) >= dragThreshold;
    if (far && !this.boxing) {
      this.moved = true;
      if (!this.touch && !this.intents.isPlacing()) this.boxing = true;
    }
    if (this.boxing) this.drawBox(pointer.x, pointer.y);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const start = this.start;
    const boxing = this.boxing;
    const moved = this.moved;
    this.reset();
    if (!start || pointer.upElement !== this.scene.game.canvas) return;
    const additive = !this.touch && pointer.event.shiftKey;
    if (boxing) {
      const rect = rectFromPoints(start.x, start.y, pointer.x, pointer.y);
      const big = rect.width >= dragThreshold || rect.height >= dragThreshold;
      if (big) this.intents.selectBox(rect, additive);
      // El área es de un solo uso: con la caja hecha vuelve el paneo normal.
      if (big && this.touch && this.intents.isAreaArmed()) this.intents.disarmArea();
      return;
    }
    if (moved) return;
    if (this.intents.isPlacing()) {
      this.intents.placementTap(pointer.worldX, pointer.worldY, this.touch);
      return;
    }
    this.tap(pointer, additive);
  }

  private tap(pointer: Phaser.Input.Pointer, additive: boolean): void {
    const { worldX, worldY } = pointer;
    const unit = this.intents.pick(worldX, worldY, this.touch ? touchSlop / this.scene.cameras.main.zoom : 0);
    if (this.intents.hasPendingOrder()) {
      this.intents.completePending(worldX, worldY, unit);
      return;
    }
    if (unit) {
      const now = this.scene.time.now;
      const isDouble = this.lastTap?.id === unit.unitId && now - this.lastTap.at < doubleTapMs;
      this.lastTap = { id: unit.unitId, at: now };
      if (isDouble && unit.team === 'player') this.intents.selectSameType(unit);
      else if (this.touch && isFoeOfPlayer(unit.team) && this.intents.hasCommandable()) this.intents.command(worldX, worldY, unit);
      else this.intents.selectUnit(unit, additive);
      return;
    }
    this.lastTap = null;
    // En táctil no hay clic derecho: tocar el piso con tropas elegidas las mueve.
    if (this.touch && this.intents.hasCommandable()) this.intents.command(worldX, worldY, undefined);
    else if (!additive) this.intents.clearSelection();
  }

  /** Dibuja la caja en coordenadas de mundo: con scrollFactor 0 el zoom la correría de lugar. */
  private drawBox(x: number, y: number): void {
    if (!this.start) return;
    const camera = this.scene.cameras.main;
    const a = camera.getWorldPoint(this.start.x, this.start.y);
    const b = camera.getWorldPoint(x, y);
    const rect = rectFromPoints(a.x, a.y, b.x, b.y);
    const step = 3 / camera.zoom;
    this.box.clear();
    this.box.fillStyle(boxColor, 0.12).fillRect(rect.x, rect.y, rect.width, rect.height);
    this.box.fillStyle(boxColor, 0.95);
    // borde de "hormiguitas" en bloques de 3 px de pantalla, para que se lea pixel
    for (let px = rect.x; px < rect.x + rect.width; px += step * 2) {
      this.box.fillRect(px, rect.y, step, step).fillRect(px, rect.y + rect.height - step, step, step);
    }
    for (let py = rect.y; py < rect.y + rect.height; py += step * 2) {
      this.box.fillRect(rect.x, py, step, step).fillRect(rect.x + rect.width - step, py, step, step);
    }
  }

  private isMultiTouch(): boolean {
    return this.scene.input.pointer1.isDown && this.scene.input.pointer2.isDown;
  }

  private reset(): void {
    this.longPress?.remove();
    this.longPress = undefined;
    this.start = null;
    this.boxing = false;
    this.moved = false;
    this.box.clear();
  }
}
