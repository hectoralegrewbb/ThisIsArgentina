import Phaser from 'phaser';
import type { Team } from '../../core/teams';
import type { SimUnit } from '../../units/battleSim';
import { EmoteDirector, type EmoteActor, type EmoteKind } from './emoteDirector';
import { EmoteLayer, type EmoteAnchor } from './emoteLayer';

/** Cada cuánto se mira quién está quieto (no hace falta cada cuadro). */
const observeEveryMs = 250;

/**
 * Pega el director de globos con el mundo: recibe lo que pasa en el ejército y dibuja
 * los globos. Corre con el reloj de la escena, así el festejo final se ve aunque la partida
 * ya esté cerrada.
 */
export class ArmyEmotes {
  readonly director = new EmoteDirector();
  private readonly layer: EmoteLayer;
  private observedAt = -Infinity;

  constructor(
    private readonly scene: Phaser.Scene,
    anchors: (id: string) => EmoteAnchor | undefined,
    reducedMotion: () => boolean,
  ) {
    this.layer = new EmoteLayer(scene, anchors, reducedMotion);
    const tick = (): void => this.tick();
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
      this.layer.clear();
    });
  }

  /** Lo llama el ejército en cada paso de la partida. */
  observe(units: readonly SimUnit[], isIdle: (id: string) => boolean): void {
    const now = this.scene.time.now;
    if (now - this.observedAt < observeEveryMs) return;
    this.observedAt = now;
    const actors: EmoteActor[] = [];
    units.forEach((u) => {
      if (!u.isStatic && u.hp > 0) actors.push({ id: u.id, team: u.team, col: u.pos.col, row: u.pos.row, idle: isIdle(u.id) });
    });
    this.director.observe(actors, now);
  }

  hurt(unitId: string): void {
    this.director.hurt(unitId, this.scene.time.now);
  }

  healed(unitIds: readonly string[]): void {
    this.director.healed(unitIds, this.scene.time.now);
  }

  died(unitId: string): void {
    this.director.died(unitId, this.scene.time.now);
  }

  celebrate(happy: (team: Team) => boolean): void {
    this.director.celebrate(happy, this.scene.time.now);
  }

  /** Para pruebas y depuración: muestra un globo ya mismo. */
  force(unitId: string, kind: EmoteKind): void {
    this.layer.show({ unitId, kind, durationMs: 1500 }, this.scene.time.now);
  }

  visible(): number {
    return this.layer.count();
  }

  private tick(): void {
    const now = this.scene.time.now;
    this.director.drain(now).forEach((show) => this.layer.show(show, now));
    this.layer.update(now);
  }
}
