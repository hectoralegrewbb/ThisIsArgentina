import Phaser from 'phaser';
import { rectFromPoints, type ScreenRect } from '../core/selection';
import type { WorldEntity } from './entity';
import { pixelTextImage } from './pixelFx';
import { isFoeOfPlayer } from './teamTint';
import { pixelScale } from './textureFactory';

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
  /** Dos toques en el piso: van para allá peleando con lo que se cruce. */
  charge(worldX: number, worldY: number): void;
  /** Completa la orden pendiente del HUD (mover, atacar, patrullar) en ese punto. */
  completePending(worldX: number, worldY: number, unit: WorldEntity | undefined): void;
  cancelPending(): void;
  longPressFeedback(): void;
  /** Cuántas tropas propias caen en la caja que se está dibujando. */
  countInBox(rect: ScreenRect): number;
  /** Entró o salió alguien de la caja (para sentirlo en la mano). */
  boxTick(): void;
  /** Hay un menú del HUD abierto: este toque lo cierra y no le ordena nada a nadie. */
  isMenuOpen(): boolean;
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
/** Dos toques en el piso cuentan como doble si caen cerca (el dedo no repite el pixel). */
const doubleTapSlop = 40;
const touchSlop = 30;
const boxColor = 0x7dff8a;

/**
 * Mouse: arrastre izquierdo = caja, clic = elegir (Shift suma), doble clic = mismo tipo,
 * clic derecho = mover/atacar. Táctil: tocar elige u ordena, dos toques en el piso avanzan atacando,
 * mantener 350 ms y arrastrar = caja (cuenta cuántas tropas lleva). El paneo lo resuelve la cámara.
 */
export class SelectionInput {
  private readonly box: Phaser.GameObjects.Graphics;
  private start: { x: number; y: number } | null = null;
  private boxing = false;
  private moved = false;
  private touch = false;
  private longPress?: Phaser.Time.TimerEvent;
  private lastTap: { id: string; at: number } | null = null;
  private lastGround: { x: number; y: number; at: number } | null = null;
  /** Este toque empezó con un menú abierto. */
  private swallowed = false;
  private counted = 0;
  private countLabel: Phaser.GameObjects.Image | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly intents: SelectionIntents,
  ) {
    this.box = scene.add.graphics().setDepth(200000);
    scene.input.mouse?.disableContextMenu();
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    // La caja vale aunque se suelte encima del HUD.
    scene.input.on('pointerupoutside', this.onUp, this);
  }

  /** La cámara no panea mientras se dibuja una caja. */
  isBoxing(): boolean {
    return this.boxing;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.downElement !== this.scene.game.canvas) return;
    this.touch = pointer.wasTouch;
    this.swallowed = this.intents.isMenuOpen();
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
    if (!this.boxing) return;
    this.drawBox(pointer.x, pointer.y);
    this.updateCount(pointer);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const start = this.start;
    const boxing = this.boxing;
    const moved = this.moved;
    this.reset();
    if (!start) return;
    const additive = !this.touch && pointer.event.shiftKey;
    if (boxing) {
      const rect = rectFromPoints(start.x, start.y, pointer.x, pointer.y);
      const big = rect.width >= dragThreshold || rect.height >= dragThreshold;
      if (big) this.intents.selectBox(rect, additive);
      // El área es de un solo uso: con la caja hecha vuelve el paneo normal.
      if (big && this.touch && this.intents.isAreaArmed()) this.intents.disarmArea();
      return;
    }
    if (moved || this.swallowed || pointer.upElement !== this.scene.game.canvas) return;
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
      const now = pointer.upTime;
      const isDouble = this.lastTap?.id === unit.unitId && now - this.lastTap.at < doubleTapMs;
      this.lastTap = { id: unit.unitId, at: now };
      if (isDouble && unit.team === 'player') this.intents.selectSameType(unit);
      else if (this.touch && isFoeOfPlayer(unit.team) && this.intents.hasCommandable()) this.intents.command(worldX, worldY, unit);
      else this.intents.selectUnit(unit, additive);
      return;
    }
    this.lastTap = null;
    // En táctil no hay clic derecho: tocar el piso con tropas elegidas las mueve.
    if (this.touch && this.intents.hasCommandable()) this.orderToGround(pointer);
    else if (!additive) this.intents.clearSelection();
  }

  /**
   * Un toque mueve ya; si enseguida cae otro al lado, la misma orden pasa a ser avanzar atacando.
   * El tiempo es el del dedo (el del evento), no el del cuadro: anda igual en un celular lento.
   */
  private orderToGround(pointer: Phaser.Input.Pointer): void {
    const now = pointer.upTime;
    const last = this.lastGround;
    const again = last && now - last.at < doubleTapMs && Phaser.Math.Distance.Between(last.x, last.y, pointer.x, pointer.y) < doubleTapSlop;
    this.lastGround = again ? null : { x: pointer.x, y: pointer.y, at: now };
    if (again) this.intents.charge(pointer.worldX, pointer.worldY);
    else this.intents.command(pointer.worldX, pointer.worldY, undefined);
  }

  /** El número de tropas encerradas viaja al lado del dedo; cada una que entra se siente. */
  private updateCount(pointer: Phaser.Input.Pointer): void {
    if (!this.start) return;
    const count = this.intents.countInBox(rectFromPoints(this.start.x, this.start.y, pointer.x, pointer.y));
    if (count !== this.counted) {
      if (this.touch) this.intents.boxTick();
      this.counted = count;
      this.countLabel?.destroy();
      this.countLabel = count ? pixelTextImage(this.scene, 0, 0, String(count), boxColor).setDepth(200001) : null;
    }
    const at = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const upward = pointer.y < this.start.y;
    this.countLabel?.setPosition(Math.round(at.x), Math.round(at.y + (upward ? -14 : -18) * pixelScale));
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
    this.counted = 0;
    this.countLabel?.destroy();
    this.countLabel = null;
  }
}
