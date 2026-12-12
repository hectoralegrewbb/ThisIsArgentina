import Phaser from 'phaser';
import type { FollowView } from '../core/gameState';
import { approach } from './cameraBounds';
import { clamp } from './isoMath';
import { zoomLevels } from './zoomMath';

/** Lo que la cámara de seguimiento necesita del ejército. */
export interface FollowArmy {
  centerOf(ids: string[]): { x: number; y: number } | null;
  isIdle(id: string): boolean;
  unit(id: string): unknown;
}

export interface FollowHooks {
  /** Se cierra solo (llegaron, se ven en la cámara grande o cayeron todas). */
  close(reason: 'arrived' | 'fallen'): void;
  /** Tropas que siguen vivas (para que el HUD cuente bien). */
  updateIds(ids: string[]): void;
}

const followTau = 0.16;
/** Segundos quietas en destino para cerrar solo. */
const settleSeconds = 2.2;
/** Segundos a la vista de la cámara grande para cerrar solo. */
const visibleSeconds = 1;
const ignoreEveryMs = 500;

/**
 * Segunda cámara que se dibuja dentro del marco `.pip__view` del HUD. Sigue al centro del grupo
 * (o a un lugar fijo después de intercambiar) con un acercamiento suave, un poco más lejos que la
 * cámara grande para ver alrededor. No dibuja lo que vive en pantalla (scrollFactor 0).
 */
export class FollowCamera {
  private camera: Phaser.Cameras.Scene2D.Camera | null = null;
  private spot = { x: 0, y: 0 };
  private settledFor = 0;
  private visibleFor = 0;
  /** Las tropas salieron alguna vez de la cámara grande (recién ahí "verlas" cierra el recuadro). */
  private leftView = false;
  private watchKey = '';
  private sinceIgnore = ignoreEveryMs;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly army: FollowArmy,
    private readonly hooks: FollowHooks,
    private readonly frame: () => HTMLElement | null = () => document.querySelector<HTMLElement>('.pip__view'),
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  /** La cámara grande se fue a otro lado: el recuadro recuerda dónde estaba. */
  rememberSpot(x: number, y: number): void {
    this.spot = { x, y };
  }

  /** Centro de lo que muestra el recuadro (tropas o lugar). */
  focus(follow: FollowView): { x: number; y: number } | null {
    return follow.showing === 'spot' ? this.spot : this.army.centerOf(follow.ids);
  }

  update(follow: FollowView | null, deltaMs: number): void {
    const rect = follow ? this.frame()?.getBoundingClientRect() : null;
    if (!follow || !rect || rect.width < 8) {
      this.hide();
      return;
    }
    const alive = follow.ids.filter((id) => this.army.unit(id));
    if (!alive.length) {
      this.hide();
      this.hooks.close('fallen');
      return;
    }
    if (alive.length !== follow.ids.length) this.hooks.updateIds(alive);

    const camera = this.ensureCamera();
    const fresh = !camera.visible;
    const main = this.scene.cameras.main;
    camera.setViewport(Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height));
    camera.setZoom(clamp(main.zoom * 0.75, zoomLevels[0], 4 / 3));
    camera.setVisible(true);

    const dt = Math.min(0.1, deltaMs / 1000);
    const target = this.focus({ ...follow, ids: alive }) ?? this.spot;
    const mid = camera.midPoint;
    const jump = fresh || Math.hypot(mid.x - target.x, mid.y - target.y) > 2000;
    camera.centerOn(jump ? target.x : approach(mid.x, target.x, dt, followTau), jump ? target.y : approach(mid.y, target.y, dt, followTau));

    this.sinceIgnore += deltaMs;
    if (this.sinceIgnore >= ignoreEveryMs) {
      this.sinceIgnore = 0;
      this.ignoreScreenSpace(camera);
    }
    const key = `${follow.showing}:${follow.ids.join(',')}`;
    if (key !== this.watchKey) this.resetWatch(key);
    if (follow.pinned || follow.showing === 'spot') {
      this.settledFor = 0;
      this.visibleFor = 0;
      return;
    }
    this.settledFor = alive.every((id) => this.army.isIdle(id)) ? this.settledFor + dt : 0;
    const visible = main.worldView.contains(target.x, target.y);
    if (!visible) this.leftView = true;
    this.visibleFor = visible && this.leftView ? this.visibleFor + dt : 0;
    if (this.settledFor >= settleSeconds || this.visibleFor >= visibleSeconds) this.hooks.close('arrived');
  }

  /** Para tests y E2E: centro y tamaño en pantalla de lo que muestra. */
  info(): { visible: boolean; x: number; y: number; width: number } {
    const camera = this.camera;
    if (!camera?.visible) return { visible: false, x: 0, y: 0, width: 0 };
    return { visible: true, x: camera.midPoint.x, y: camera.midPoint.y, width: camera.width };
  }

  private resetWatch(key: string): void {
    this.watchKey = key;
    this.settledFor = 0;
    this.visibleFor = 0;
    this.leftView = false;
  }

  private ensureCamera(): Phaser.Cameras.Scene2D.Camera {
    if (this.camera) return this.camera;
    const camera = this.scene.cameras.add(0, 0, 10, 10, false, 'follow');
    camera.setBackgroundColor('#1a1c2c');
    camera.setRoundPixels(true);
    camera.setVisible(false);
    this.camera = camera;
    this.sinceIgnore = ignoreEveryMs;
    return camera;
  }

  private ignoreScreenSpace(camera: Phaser.Cameras.Scene2D.Camera): void {
    this.scene.children.list.forEach((child) => {
      const scrolled = child as Phaser.GameObjects.GameObject & { scrollFactorX?: number };
      if (scrolled.scrollFactorX === 0) camera.ignore(child);
    });
  }

  private hide(): void {
    if (!this.camera?.visible) return;
    this.camera.setVisible(false);
    this.watchKey = '';
  }

  private destroy(): void {
    if (this.camera) this.scene.cameras.remove(this.camera);
    this.camera = null;
  }
}
