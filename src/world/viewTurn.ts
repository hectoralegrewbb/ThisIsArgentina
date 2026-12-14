import Phaser from 'phaser';
import { gridToWorld, worldToGrid } from './isoMath';
import { orbitOffset, turnEase, turnZoomDip } from './orbitMath';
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
  /** La imagen del suelo: gira entera, como una maqueta. */
  ground(): Phaser.GameObjects.Image | null;
}

const turnMs = 640;
const quarterTurn = Math.PI / 2;

type WorldObject = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.Depth &
  Phaser.GameObjects.Components.Visible;

interface Pinned {
  obj: WorldObject;
  x: number;
  y: number;
  depth: number;
}

interface GroundRig {
  image: Phaser.GameObjects.Image;
  outer: Phaser.GameObjects.Container;
  spin: Phaser.GameObjects.Container;
  depth: number;
}

/** Lo que vive en el mundo con posición propia (no pegado a la pantalla). */
function isWorldObject(obj: Phaser.GameObjects.GameObject): obj is WorldObject {
  const t = obj as Partial<WorldObject> & { scrollFactorX?: number };
  return typeof t.x === 'number' && typeof t.setDepth === 'function' && t.scrollFactorX !== 0;
}

/** Trazos y partículas dibujados en coordenadas del mapa: no se pueden girar sueltos, se esconden un instante. */
function isLooseDrawing(obj: Phaser.GameObjects.GameObject): boolean {
  const loose = obj instanceof Phaser.GameObjects.Graphics || obj instanceof Phaser.GameObjects.Particles.ParticleEmitter;
  return loose && (obj as WorldObject).x === 0 && (obj as WorldObject).y === 0;
}

/**
 * Giro de maqueta, como en Fez: el mundo se congela y gira 90° sobre su eje vertical alrededor del
 * punto que mira la cámara. El piso gira entero, aplastado como se ve en isométrico, así que conserva
 * su forma; edificios, árboles y tropas siguen parados y se deslizan por su órbita. A mitad del giro
 * (45°) el arte pasa al cuarto nuevo y el resto del recorrido termina con un leve rebote.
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
    const camera = this.deps.scene.cameras.main;
    const focus = worldToGrid(camera.midPoint.x, camera.midPoint.y);
    const apply = (): void => {
      setViewRotation(viewQuarter() + direction, this.deps.mapSide);
      this.deps.relayout();
      const at = gridToWorld(focus.col, focus.row);
      this.deps.jumpTo(at.x, at.y);
      this.deps.turned(viewQuarter());
    };
    this.deps.lockCamera(true);

    if (this.deps.reducedMotion()) {
      camera.fadeOut(110, 26, 28, 44, (_cam: Phaser.Cameras.Scene2D.Camera, progress: number) => {
        if (progress < 1) return;
        apply();
        camera.fadeIn(160);
        this.finish();
      });
      return true;
    }

    this.orbit(direction, apply);
    return true;
  }

  private finish(): void {
    this.deps.lockCamera(false);
    this.busy = false;
  }

  /** El giro animado: congela, orbita hasta 45°, cambia de cuarto y termina el recorrido. */
  private orbit(direction: 1 | -1, apply: () => void): void {
    const { scene } = this.deps;
    const camera = scene.cameras.main;
    const zoom = camera.zoom;
    scene.tweens.timeScale = 0;
    const hidden = this.hideLoose();
    let center = { x: camera.midPoint.x, y: camera.midPoint.y };
    let pinned = this.pin();
    let ground = this.rigGround(center);
    let swapped = false;
    let elapsed = 0;

    const place = (theta: number): void => {
      for (const p of pinned) {
        if (!p.obj.active) continue;
        const o = orbitOffset(p.x - center.x, p.y - center.y, theta);
        p.obj.setPosition(center.x + o.x, center.y + o.y);
        p.obj.setDepth(p.depth + o.y - (p.y - center.y));
      }
      ground?.spin.setRotation(theta);
    };
    const release = (): void => {
      pinned.forEach((p) => p.obj.active && p.obj.setPosition(p.x, p.y).setDepth(p.depth));
      this.unrigGround(ground);
      ground = null;
    };

    const tick = (_time: number, delta: number): void => {
      elapsed += Math.min(delta, 50);
      const k = Math.min(1, elapsed / turnMs);
      const eased = turnEase(k);
      if (!swapped && eased >= 0.5) {
        // Mitad del giro: se pasa al cuarto nuevo y se sigue desde −45° hasta quedar derecho.
        swapped = true;
        release();
        apply();
        center = { x: camera.midPoint.x, y: camera.midPoint.y };
        pinned = this.pin();
        ground = this.rigGround(center);
      }
      place(direction * quarterTurn * (swapped ? eased - 1 : eased));
      camera.setZoom(zoom * turnZoomDip(k));
      if (k < 1) return;
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
      release();
      hidden.forEach((obj) => obj.active && obj.setVisible(true));
      camera.setZoom(zoom);
      scene.tweens.timeScale = 1;
      this.finish();
    };
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick));
  }

  /** Foto de dónde está cada cosa del mundo para hacerla orbitar desde ahí. */
  private pin(): Pinned[] {
    const ground = this.deps.ground();
    return this.deps.scene.children.list
      .filter((obj): obj is WorldObject => obj !== ground && isWorldObject(obj) && !isLooseDrawing(obj))
      .map((obj) => ({ obj, x: obj.x, y: obj.y, depth: obj.depth }));
  }

  private hideLoose(): WorldObject[] {
    const loose = this.deps.scene.children.list.filter(
      (obj): obj is WorldObject => isLooseDrawing(obj) && (obj as WorldObject).visible,
    );
    loose.forEach((obj) => obj.setVisible(false));
    return loose;
  }

  /**
   * El suelo entra en tres cajas anidadas: estirar al doble en vertical, rotar y volver a aplastar.
   * Así gira como un rombo de verdad, sin deformarse.
   */
  private rigGround(center: { x: number; y: number }): GroundRig | null {
    const image = this.deps.ground();
    if (!image) return null;
    const { scene } = this.deps;
    const depth = image.depth;
    const x = image.x;
    const y = image.y;
    // El giro de la maqueta es la excepción aprobada a la regla pixel: el control no la cuenta.
    const outer = scene.add.container(center.x, center.y).setScale(1, 0.5).setDepth(depth).setData('pixelAuditSkip', true);
    const spin = scene.add.container(0, 0);
    const lift = scene.add.container(0, 0).setScale(1, 2);
    outer.add(spin);
    spin.add(lift);
    lift.add(image);
    image.setPosition(x - center.x, y - center.y);
    return { image, outer, spin, depth };
  }

  private unrigGround(rig: GroundRig | null): void {
    if (!rig) return;
    const { image, outer } = rig;
    const x = image.x + outer.x;
    const y = image.y + outer.y;
    image.parentContainer?.remove(image);
    if (!image.displayList) image.addToDisplayList();
    image.setPosition(x, y).setDepth(rig.depth);
    outer.destroy();
  }
}
