import Phaser from 'phaser';
import { pixelScale } from '../textureFactory';
import type { EmoteKind, EmoteShow } from './emoteDirector';

export const emoteTexture = 'emotes';

/** Lo mínimo de una tropa para dibujarle el globo encima. */
export interface EmoteAnchor {
  readonly x: number;
  readonly headY: number;
  readonly active: boolean;
}

interface Bubble {
  sprite: Phaser.GameObjects.Image;
  kind: EmoteKind;
  shownAt: number;
  hideAt: number;
}

/** Cuadros del globo: aparece en dos pasos, queda, y se va en dos pasos (sin escalar: pixel entero). */
const popStepMs = 70;
const bobEveryMs = 420;
/** El globo queda por encima de la barra de vida. */
const gapAboveHead = 7 * pixelScale;
/** La colita está en la columna 4-5 de 13: el globo se ancla ahí para que apunte a la cabeza. */
const tailOriginX = 5 / 13;

/** Dibuja los globos sobre las tropas y los mueve con ellas. */
export class EmoteLayer {
  private readonly bubbles = new Map<string, Bubble>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly anchors: (id: string) => EmoteAnchor | undefined,
    private readonly reducedMotion: () => boolean,
  ) {}

  show({ unitId, kind, durationMs }: EmoteShow, now: number): void {
    const current = this.bubbles.get(unitId);
    if (current) {
      current.kind = kind;
      current.hideAt = now + durationMs;
      current.sprite.setFrame(kind);
      return;
    }
    if (!this.anchors(unitId)) return;
    const sprite = this.scene.add.image(0, 0, emoteTexture, this.reducedMotion() ? kind : 'pop0');
    sprite.setOrigin(tailOriginX, 1).setScale(pixelScale).setDepth(99994);
    this.bubbles.set(unitId, { sprite, kind, shownAt: now, hideAt: now + durationMs });
    this.place(unitId, this.bubbles.get(unitId)!, now);
  }

  update(now: number): void {
    this.bubbles.forEach((bubble, id) => {
      const anchor = this.anchors(id);
      if (!anchor || !anchor.active || now >= bubble.hideAt + 2 * popStepMs) {
        this.remove(id);
        return;
      }
      this.place(id, bubble, now);
    });
  }

  /** Cuántos globos hay en pantalla (para pruebas). */
  count(): number {
    return this.bubbles.size;
  }

  clear(): void {
    [...this.bubbles.keys()].forEach((id) => this.remove(id));
  }

  private place(id: string, bubble: Bubble, now: number): void {
    const anchor = this.anchors(id);
    if (!anchor) return;
    const still = this.reducedMotion();
    bubble.sprite.setFrame(still ? bubble.kind : frameAt(bubble, now));
    const bob = still ? 0 : Math.floor((now - bubble.shownAt) / bobEveryMs) % 2 === 1 ? -pixelScale : 0;
    bubble.sprite.setPosition(Math.round(anchor.x), Math.round(anchor.headY - gapAboveHead + bob));
    const cam = this.scene.cameras.main.worldView;
    bubble.sprite.setVisible(cam.contains(anchor.x, anchor.headY));
  }

  private remove(id: string): void {
    this.bubbles.get(id)?.sprite.destroy();
    this.bubbles.delete(id);
  }
}

/** pop0 → pop1 → ícono → pop1 → pop0. */
function frameAt(bubble: Bubble, now: number): string {
  const sinceShow = now - bubble.shownAt;
  if (sinceShow < popStepMs) return 'pop0';
  if (sinceShow < 2 * popStepMs) return 'pop1';
  const untilHide = bubble.hideAt - now;
  if (untilHide <= -popStepMs) return 'pop0';
  if (untilHide <= 0) return 'pop1';
  return bubble.kind;
}
