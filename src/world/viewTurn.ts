import type Phaser from 'phaser';
import { jellyCanvas } from './canvasJelly';
import { gridToWorld, worldToGrid } from './isoMath';
import { setViewRotation, viewQuarter } from './viewRotation';

export interface ViewTurnDeps {
  scene: Phaser.Scene;
  /** Lado del mapa en casillas (los mapas son cuadrados). */
  mapSide: number;
  /** Frena la cámara mientras gira y la vuelve a soltar. */
  lockCamera(locked: boolean): void;
  jumpTo(x: number, y: number): void;
  /** Reubica todo lo que se dibuja (suelo, edificios, props, tropas, puntos). */
  relayout(): void;
  /** Ya giró: avisar al HUD (minimapa) con el cuarto nuevo. */
  turned(quarter: number): void;
  reducedMotion(): boolean;
  /** Destello del color de la facción en el corte. */
  flashColor: number;
}

/** Inclinación de la cámara a cada lado del corte (radianes). */
const tilt = 0.36;
const outMs = 210;
const inMs = 620;

/**
 * Gira el mundo un cuarto de vuelta con efecto gelatina: la cámara toma impulso (se inclina hacia
 * atrás y se aleja) mientras el canvas se aplasta, en el punto medio un destello tapa el cambio,
 * el mundo se reacomoda girado y vuelve con un rebote elástico que tiembla hasta asentarse.
 * La cámara queda mirando la misma casilla. Sin movimiento: fundido corto.
 */
export class ViewTurn {
  private busy = false;

  constructor(private readonly deps: ViewTurnDeps) {
    setViewRotation(0, deps.mapSide);
  }

  get turning(): boolean {
    return this.busy;
  }

  turn(direction: 1 | -1): boolean {
    if (this.busy) return false;
    this.busy = true;
    const { scene } = this.deps;
    const camera = scene.cameras.main;
    const focus = worldToGrid(camera.midPoint.x, camera.midPoint.y);
    const apply = (): void => {
      setViewRotation(viewQuarter() + direction, this.deps.mapSide);
      this.deps.relayout();
      const at = gridToWorld(focus.col, focus.row);
      this.deps.jumpTo(at.x, at.y);
      this.deps.turned(viewQuarter());
    };
    this.deps.lockCamera(true);
    const done = (): void => {
      this.deps.lockCamera(false);
      this.busy = false;
    };

    if (this.deps.reducedMotion()) {
      camera.fadeOut(110, 26, 28, 44, (_cam: Phaser.Cameras.Scene2D.Camera, progress: number) => {
        if (progress < 1) return;
        apply();
        camera.fadeIn(160);
        done();
      });
      return true;
    }

    const zoom = camera.zoom;
    const canvas = scene.game.canvas;
    jellyCanvas(canvas, 'windUp', direction, outMs);
    scene.tweens.add({
      targets: camera,
      rotation: direction * tilt,
      zoom: zoom * 0.84,
      duration: outMs,
      ease: 'Back.easeIn',
      onComplete: () => {
        apply();
        const color = this.deps.flashColor;
        camera.flash(200, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, true);
        camera.setRotation(-direction * tilt);
        jellyCanvas(canvas, 'wobble', direction, inMs);
        // Giro y zoom con elástico: se pasan, vuelven y tiemblan hasta quedar quietos.
        scene.tweens.add({ targets: camera, rotation: 0, duration: inMs, ease: 'Elastic.easeOut', easeParams: [1, 0.42] });
        scene.tweens.add({
          targets: camera,
          zoom,
          duration: inMs,
          ease: 'Elastic.easeOut',
          easeParams: [0.6, 0.5],
          onComplete: () => {
            camera.setRotation(0).setZoom(zoom);
            done();
          },
        });
      },
    });
    return true;
  }
}
