import type Phaser from 'phaser';
import type { SelectedUnit, Team } from '../core/gameState';
import { perTeam, type Alliances } from '../core/teams';
import type { NavGrid } from '../core/pathfinding';
import type { ScreenRect } from '../core/selection';
import { rectContains } from '../core/selection';
import type { FactionDef } from '../factions';
import type { GridPoint } from '../maps/types';
import type { Footprint } from '../maps/layout';
import { BattleSim, type CombatRole, type SimEvent, type SimUnit } from '../units/battleSim';
import { kindRole, kindsOfRole, troopDef, type TroopKind } from '../units/troops';
import type { BuffStat } from '../units/traits';
import type { UnitDef } from '../units/types';
import { customUnit } from '../units/customUnits';
import { describeOrder, type Order, type OrderKind } from '../units/orders';
import { gridDeltaToWorld, gridToWorld } from './isoMath';
import { bodyTypes } from './pixel/personArt';
import type { WorldEntity } from './entity';
import { StructureView } from './structureView';
import { UnitView } from './unitView';
import { ArmyEmotes } from './emotes/armyEmotes';
import { pixelScale } from './textureFactory';
import { WeaponFx } from './weaponFx';
import { shotFor, structureShot, swingFor } from './weaponStyles';
import type { WorldFx } from './worldFx';

export interface ArmyConfig {
  nav: NavGrid;
  rally: Record<Team, GridPoint>;
  /** Bandos de la partida (1 contra 1 si falta). */
  alliances?: Alliances;
  factions: Record<Team, FactionDef>;
  teamColors: Record<Team, number>;
  fx: WorldFx;
  reducedMotion: () => boolean;
  /** Avisa muertes (y edificios caídos) para población, selección y partida. */
  onDeath(death: ArmyDeath): void;
  /** Un edificio quedó como nuevo gracias a una reparación. */
  onRepaired?(id: string, team: Team): void;
  /** Momento sonoro del mundo (golpe, disparo, caída) en coordenadas de mundo. */
  onCue?(cue: WorldCue, x: number, y: number): void;
  /** Algo de un bando recibió daño (para pings en el minimapa y avisos). */
  onHurt?(team: Team, x: number, y: number, structure: boolean): void;
}

/** Chispa dorada cuando el golpe aprovecha la ventaja de rol (cuerpo a cuerpo a los de lejos, etc.). */
const effectiveHitColor = 0xffd23f;

export type WorldCue = 'swing' | 'shot' | 'hit' | 'structureHit' | 'death' | 'vehicleDeath' | 'collapse' | 'heal' | 'repaired' | 'splash';

export interface ArmyDeath {
  id: string;
  team: Team;
  structure: boolean;
  /** null cuando nadie la mató (temporales que se van, barricadas que se desarman). */
  killerTeam: Team | null;
  at: { x: number; y: number };
  /** Temporales de habilidades: no cuentan población ni bajas. */
  temporary: boolean;
}

export interface StructurePlacement {
  team: Team;
  def: UnitDef;
  footprint: Footprint;
  textureKey: string;
  /** 0..1; si es menor a 1 nace en obra con la vida proporcional. */
  progress: number;
  heal?: { perSecond: number; radius: number } | null;
  /** Prefijo legible del id (base, ub, bunker...). */
  tag: string;
}

/**
 * Une la simulación con sus vistas: crea unidades, avanza el combate,
 * traduce eventos a efectos y responde consultas de selección.
 */
export class Army {
  private readonly sim: BattleSim;
  private readonly views = new Map<string, UnitView>();
  private readonly structures = new Map<string, StructureView>();
  private readonly temporary = new Set<string>();
  /** Definiciones mejoradas por nivel (N2 unidad básica, N3 tanque). */
  private readonly defs: Record<Team, Partial<Record<TroopKind, UnitDef>>> = perTeam(() => ({}));
  private counter = 0;
  /** Último aviso de "reparado" por edificio (varias unidades terminan juntas). */
  private readonly repairedAt = new Map<string, number>();
  private readonly weapons: WeaponFx;
  /** Último golpe recibido y última reparación por edificio (para sus estados animados). */
  private readonly hitAt = new Map<string, number>();
  private readonly repairingAt = new Map<string, number>();
  /** Globos de emociones sobre las tropas (sustos, corazones, charlas). */
  readonly emotes: ArmyEmotes;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: ArmyConfig,
  ) {
    this.sim = new BattleSim(config.nav, config.rally, config.alliances);
    this.weapons = new WeaponFx(scene, config.fx, config.reducedMotion);
    this.emotes = new ArmyEmotes(scene, (id) => this.views.get(id), config.reducedMotion);
  }

  /** Definición vigente de una tropa (con las mejoras de nivel). */
  unitDef(team: Team, kind: TroopKind): UnitDef {
    return this.defs[team][kind] ?? troopDef(this.config.factions[team], kind);
  }

  /** `custom`: tropa con nombre y números propios (personajes y tropas de misión), con el dibujo de `kind`. */
  spawn(team: Team, kind: TroopKind, pos: GridPoint, order?: Order, elite = 1, custom?: UnitDef): UnitView {
    const faction = this.config.factions[team];
    this.counter += 1;
    const id = `${team}-${this.counter}`;
    const role = kindRole(kind);
    const base = custom ?? this.unitDef(team, kind);
    const def = elite === 1 ? base : { ...base, hp: Math.round(base.hp * elite), dmg: Math.round(base.dmg * elite) };
    const sim = this.sim.addUnit({ id, team, def, pos, order });
    const p = gridToWorld(sim.pos.col, sim.pos.row);
    const view = new UnitView(this.scene, {
      id,
      defId: base.id,
      role,
      kind,
      team,
      factionId: faction.id,
      x: p.x,
      y: p.y,
      variant: (this.counter * 3) % bodyTypes.length,
      reducedMotion: this.config.reducedMotion(),
      art: custom ? customUnit(custom.id)?.art : undefined,
      hero: custom ? customUnit(custom.id)?.hero : undefined,
    });
    if (elite !== 1) view.markElite();
    this.views.set(id, view);
    return view;
  }

  /** Refuerzo de habilidad: aparece con un salto, se va solo y no ocupa población. */
  spawnTemporary(team: Team, role: TroopKind, anchor: GridPoint, seconds: number, elite = 1): UnitView {
    const view = this.spawn(team, role, anchor, { kind: 'guard', anchor }, elite);
    this.temporary.add(view.unitId);
    view.popIn();
    view.markTemporary(seconds);
    // Uno de cada tres llega con banderita: se lee "vinimos a dar una mano", no "salieron de la nada".
    if (this.counter % 3 === 0) this.scene.time.delayedCall(260, () => this.emotes.force(view.unitId, 'flag'));
    this.scene.time.delayedCall(seconds * 1000, () => this.dismiss(view.unitId));
    return view;
  }

  /** Saca una unidad sin pelea (las temporales que terminan su tiempo). */
  dismiss(id: string): void {
    const view = this.views.get(id);
    if (!view) return;
    this.sim.removeUnit(id);
    this.views.delete(id);
    this.config.fx.puff(view.x, view.y, 0xf4f1e8, 0.8);
    // Las temporales se despiden; las demás (barricadas, tropas de misión que se van) caen como siempre.
    if (this.temporary.has(id)) view.leave(() => undefined);
    else view.die(() => undefined);
    this.config.onDeath({ id, team: view.team, structure: false, killerTeam: null, at: { x: view.x, y: view.y }, temporary: this.temporary.delete(id) });
  }

  /** Mejora de nivel para un rol: las que nacen y las que ya están en el mapa. */
  upgradeRole(team: Team, role: CombatRole, hpMult: number, dmgMult: number): void {
    kindsOfRole(role).forEach((kind) => {
      const def = this.unitDef(team, kind);
      this.defs[team][kind] = { ...def, hp: Math.round(def.hp * hpMult), dmg: Math.round(def.dmg * dmgMult) };
      this.sim.upgrade(team, def.id, hpMult, dmgMult);
    });
    this.views.forEach((view) => {
      if (view.team !== team || view.role !== role) return;
      view.showBuff(true, 0xf6c445);
      const unit = this.sim.get(view.unitId);
      if (unit) view.setHp(unit.hp / unit.maxHp);
    });
  }

  /** Buff o debuff a todo un bando, con flechitas sobre algunas cabezas. */
  buffTeam(team: Team, stat: BuffStat, mult: number, seconds: number, source: string): void {
    const ids = this.sim.teamIds(team);
    this.sim.buff(ids, stat, mult, seconds, source);
    const up = stat === 'taken' ? mult < 1 : mult > 1;
    ids.slice(0, 14).forEach((id, i) => this.scene.time.delayedCall(i * 35, () => this.views.get(id)?.showBuff(up, up ? 0x7dff8a : 0xc59bff)));
  }

  /** Buff o debuff a unidades puntuales; `show` les pone la flechita (para no llenar de flechas cada pulso). */
  buffUnits(ids: string[], stat: BuffStat, mult: number, seconds: number, source: string, show = false): void {
    this.sim.buff(ids, stat, mult, seconds, source);
    if (!show) return;
    const up = stat === 'taken' ? mult < 1 : mult > 1;
    ids.slice(0, 8).forEach((id) => this.views.get(id)?.showBuff(up, up ? 0x7dff8a : 0xc59bff));
  }

  clearBuff(id: string, source: string): void {
    this.sim.clearMod(id, source);
  }

  /** Cura a todas las tropas de un bando una fracción de su vida, con destellos verdes. */
  healTeam(team: Team, fraction: number): void {
    const troops = this.sim.all().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0);
    troops.forEach((unit) => this.sim.restore(unit.id, unit.maxHp * fraction));
    troops.slice(0, 14).forEach((unit, i) =>
      this.scene.time.delayedCall(i * 35, () => {
        const view = this.views.get(unit.id);
        if (view) this.config.fx.heal(view.x, view.y - 30);
      }),
    );
    const first = troops[0] && this.views.get(troops[0].id);
    if (first) this.cue('heal', first.x, first.y);
  }

  /** Cura a una unidad (olla, Tía Pocha); `glow` le pone el destello verde. */
  healUnit(id: string, amount: number, glow = false): void {
    this.sim.restore(id, amount);
    const view = glow ? this.views.get(id) : undefined;
    if (view) this.config.fx.heal(view.x, view.y - 30);
  }

  /** Empujón (hidrante): corre a la unidad sin atravesar paredes. */
  shove(id: string, dc: number, dr: number): void {
    this.sim.shove(id, dc, dr);
  }

  /** Daño en área de un bando (artillería, habilidades). */
  damageArea(byTeam: Team, center: GridPoint, radius: number, amount: number): void {
    this.sim.damageArea(byTeam, center, radius, amount).forEach((event) => this.handle(event));
  }

  /** Mejoras de la tienda de un bando (daño, daño recibido y velocidad). */
  setTeamBonus(team: Team, bonus: Record<BuffStat, number>): void {
    this.sim.setTeamBonus(team, bonus);
  }

  disableStructure(id: string, seconds: number): void {
    this.sim.disable(id, seconds);
    this.structures.get(id)?.showSabotage(seconds * 1000);
  }

  /** Refuerzo de habilidad: se va solo y no ocupa población. */
  isTemporary(id: string): boolean {
    return this.temporary.has(id);
  }

  /** Privatización: el edificio pelea para otro bando y después vuelve. */
  setStructureTeam(id: string, team: Team): void {
    const view = this.structures.get(id);
    if (!view) return;
    this.sim.setTeam(id, team);
    view.setOwner(team, this.config.teamColors[team]);
  }

  /** Saca un edificio sin derrumbe de batalla (barricadas que vencen). */
  removeStructure(id: string): void {
    const view = this.structures.get(id);
    if (!view) return;
    this.sim.removeUnit(id);
    this.structures.delete(id);
    this.config.fx.debris(view.bodyCenter.x, view.bodyCenter.y, 6);
    view.collapse(() => view.destroy());
    this.config.onDeath({ id, team: view.team, structure: true, killerTeam: null, at: { x: view.x, y: view.y }, temporary: true });
  }

  /** Edificio fijo en el sim con su vista; nace en obra si progress < 1. */
  addStructure(spec: StructurePlacement): StructureView {
    this.counter += 1;
    const id = `${spec.team}-${spec.tag}-${this.counter}`;
    const f = spec.footprint;
    const hp = spec.def.hp * (spec.progress >= 1 ? 1 : 0.1 + 0.9 * spec.progress);
    this.sim.addStructure({ id, team: spec.team, def: spec.def, center: { col: f.col + f.w / 2, row: f.row + f.d / 2 }, radius: (Math.max(f.w, f.d) / 2) * 1.05, hp, heal: spec.heal });
    this.sim.setDormant(id, spec.progress < 1);
    const view = new StructureView(this.scene, {
      id,
      defId: spec.def.id,
      team: spec.team,
      textureKey: spec.textureKey,
      footprint: f,
      teamColor: this.config.teamColors[spec.team],
      progress: spec.progress,
      reducedMotion: this.config.reducedMotion(),
    });
    this.structures.set(id, view);
    return view;
  }

  /** Suma obra: sube la vida en proporción y avisa a la vista. */
  advanceConstruction(id: string, progress: number, deltaProgress: number): void {
    const unit = this.sim.get(id);
    const view = this.structures.get(id);
    if (!unit || !view) return;
    this.sim.restore(id, unit.maxHp * 0.9 * deltaProgress);
    this.sim.setDormant(id, progress < 1);
    view.setProgress(progress);
    view.setHp(unit.hp / unit.maxHp);
  }

  structure(id: string): StructureView | undefined {
    return this.structures.get(id);
  }

  simUnit(id: string): SimUnit | undefined {
    return this.sim.get(id);
  }

  simUnits(): SimUnit[] {
    return this.sim.all();
  }

  isIdle(id: string): boolean {
    return this.sim.isIdle(id);
  }

  update(deltaMs: number): void {
    const events = this.sim.step(deltaMs / 1000);
    events.forEach((event) => this.handle(event));
    this.emotes.observe(this.sim.all(), (id) => this.sim.isIdle(id));
    // La vida de los edificios también sube (obras, reparación y autorreparación).
    const now = this.scene.time.now;
    this.structures.forEach((view, id) => {
      const unit = this.sim.get(id);
      if (unit && Math.abs(unit.hp / unit.maxHp - view.hpRatio) >= 0.004) view.setHp(unit.hp / unit.maxHp);
      view.setCondition({
        attacked: now - (this.hitAt.get(id) ?? -Infinity) < 2500,
        repairing: now - (this.repairingAt.get(id) ?? -Infinity) < 1400,
      });
    });
    this.syncViews();
  }

  /** La vista giró: edificios a su huella y tropas a su lugar, aunque la partida esté en pausa. */
  relayout(): void {
    this.structures.forEach((view) => view?.relayout());
    this.syncViews();
  }

  private syncViews(): void {
    for (const unit of this.sim.all()) {
      const view = this.views.get(unit.id);
      if (!view) continue;
      const p = gridToWorld(unit.pos.col, unit.pos.row);
      const look = gridDeltaToWorld(unit.heading.col, unit.heading.row).x;
      view.sync(p.x, p.y, Math.abs(look) > 0.01 ? (look > 0 ? 1 : -1) : unit.facing, unit.activity);
    }
  }

  /** Edificio propio, terminado y con daño: se lo puede mandar a reparar. */
  canRepair(id: string, team: Team = 'player'): boolean {
    return this.sim.canRepair(id, team);
  }

  /** Las tropas que recibieron la orden saltan una detrás de otra, como una ola. */
  acknowledge(ids: string[]): void {
    ids.slice(0, 16).forEach((id, i) => this.scene.time.delayedCall(i * 28, () => this.views.get(id)?.acknowledge()));
  }

  issue(ids: string[], kind: OrderKind, point: GridPoint | null, targetId: string | null, team: Team = 'player'): number {
    const own = ids.filter((id) => this.views.get(id)?.team === team);
    return this.sim.issue(own, kind, point, targetId);
  }

  /** Burbuja de escudo sobre cada unidad del bando (el efecto en sí es un buff de `taken`). */
  showShields(team: Team, ms: number): void {
    const ids = this.ids(team);
    ids.forEach((id, i) => this.scene.time.delayedCall(i * 40, () => this.views.get(id)?.showShield(ms)));
  }

  get(id: string): WorldEntity | undefined {
    return this.views.get(id) ?? this.structures.get(id);
  }

  unit(id: string): UnitView | undefined {
    return this.views.get(id);
  }

  /** El protagonista en el mapa, si está (el tuyo primero, si hay uno de cada lado). */
  hero(heroId: string): UnitView | undefined {
    const found = this.all().filter((view) => view.heroId === heroId);
    return found.find((view) => view.team === 'player') ?? found[0];
  }

  /** Ids de unidades (no edificios), para selección y órdenes. */
  ids(team?: Team): string[] {
    return [...this.views.values()].filter((view) => !team || view.team === team).map((view) => view.unitId);
  }

  /** Unidades propias sin órdenes ni pelea (las invocaciones temporales no cuentan). */
  idleIds(team: Team): string[] {
    return this.ids(team).filter((id) => {
      const unit = this.sim.get(id);
      return Boolean(unit && !this.temporary.has(id) && unit.order.kind === 'idle' && unit.activity === 'idle' && !unit.targetId);
    });
  }

  all(): UnitView[] {
    return [...this.views.values()];
  }

  /** Lo de más adelante bajo el puntero, con un margen para dedos; las unidades ganan a los edificios. */
  pick(worldX: number, worldY: number, slop: number): WorldEntity | undefined {
    const unit = this.all()
      .filter((view) => view.hitTest(worldX, worldY, slop))
      .sort((a, b) => b.depth - a.depth)[0];
    if (unit) return unit;
    return [...this.structures.values()].filter((view) => view.hitTest(worldX, worldY, 0)).sort((a, b) => b.depth - a.depth)[0];
  }

  /** Unidades propias cuyo torso cae dentro del rectángulo de pantalla. */
  inScreenRect(rect: ScreenRect, camera: Phaser.Cameras.Scene2D.Camera, team: Team): string[] {
    return this.all()
      .filter((view) => view.team === team)
      .filter((view) => {
        const body = view.bodyCenter;
        return rectContains(rect, (body.x - camera.worldView.x) * camera.zoom, (body.y - camera.worldView.y) * camera.zoom);
      })
      .map((view) => view.unitId);
  }

  /** Mismo tipo que la unidad dada y visibles en pantalla (doble clic). */
  sameTypeOnScreen(id: string, camera: Phaser.Cameras.Scene2D.Camera): string[] {
    const reference = this.views.get(id);
    if (!reference) return [];
    const view = camera.worldView;
    return this.all()
      .filter((unit) => unit.team === reference.team && unit.defId === reference.defId && view.contains(unit.x, unit.y))
      .map((unit) => unit.unitId);
  }

  highlight(ids: Set<string>): void {
    this.views.forEach((view, id) => view.setSelected(ids.has(id)));
    this.structures.forEach((view, id) => view.setSelected(ids.has(id)));
  }

  snapshot(ids: string[]): SelectedUnit[] {
    const now = this.scene.time.now;
    return ids.flatMap((id) => {
      const unit = this.sim.get(id);
      if (!unit) return [];
      const hpRatio = unit.hp / unit.maxHp;
      const structure = this.structures.get(id);
      if (structure) {
        const status = !structure.isBuilt
          ? `En obra ${Math.round(structure.buildProgress * 100)}%`
          : now - (this.hitAt.get(id) ?? -Infinity) < 2500
            ? 'Bajo ataque'
            : now - (this.repairingAt.get(id) ?? -Infinity) < 1400
              ? 'Reparándose'
              : 'En pie';
        return [{ id, defId: unit.defId, team: unit.team, role: unit.role, hpRatio, status, built: structure.isBuilt }];
      }
      if (!this.views.get(id)) return [];
      return [{ id, defId: unit.defId, team: unit.team, role: unit.role, hpRatio, status: describeOrder(unit.order, unit.activity) }];
    });
  }

  centerOf(ids: string[]): { x: number; y: number } | null {
    const views = ids.map((id) => this.views.get(id)).filter((view): view is UnitView => Boolean(view));
    if (!views.length) return null;
    return {
      x: views.reduce((sum, view) => sum + view.x, 0) / views.length,
      y: views.reduce((sum, view) => sum + view.y, 0) / views.length,
    };
  }

  /** Gesto y disparo de cada facción: lunge y golpe, o proyectil propio con su impacto. */
  private showAttack(attackerId: string, targetId: string, ranged: boolean): void {
    const attacker = this.get(attackerId);
    const target = this.get(targetId);
    if (!attacker || !target) return;
    const tint = this.config.teamColors[attacker.team];
    const aim = target.isStructure ? target.bodyCenter : { x: target.x, y: target.y - 24 };
    const factionId = this.config.factions[attacker.team].id;
    if (attacker instanceof UnitView) {
      const style = ranged ? shotFor(factionId, attacker.role, attacker.defId) : null;
      attacker.attack(style ? style.recoil : 3);
      if (!style) {
        const swing = swingFor(factionId, attacker.defId);
        this.scene.time.delayedCall(90, () => target.active && this.weapons.strike(swing, aim, attacker.facing, tint));
        this.cue('swing', attacker.x, attacker.y);
        return;
      }
      this.weapons.fire(style, attacker.muzzle, aim, tint, () => undefined);
      this.cue('shot', attacker.x, attacker.y);
      return;
    }
    if (!ranged) return;
    this.weapons.fire(structureShot, { x: attacker.x, y: attacker.bodyCenter.y }, aim, tint, () => undefined);
    this.cue('shot', attacker.x, attacker.y);
  }

  /** Caída según el cuerpo: knockout con estrellitas o chatarra que explota y humea. */
  private showDeath(view: UnitView): void {
    const color = this.config.teamColors[view.team];
    if (view.role === 'tank') {
      this.config.fx.explosion(view.x, view.y, pixelScale * 0.8);
      this.config.fx.debris(view.x, view.y - 20, 8);
      this.config.fx.burst(view.x, view.y - 20, [color, 0x9aa1b0], 6, 'softDot');
      view.die(() => this.config.fx.puff(view.x, view.y, 0x5a5f6e, 1.2));
      return;
    }
    this.config.fx.burst(view.x, view.y - 20, [color, 0xffffff], 5, 'softDot');
    view.die(() => this.config.fx.puff(view.x, view.y, 0xd8d2c4));
  }

  private cue(cue: WorldCue, x: number, y: number): void {
    this.config.onCue?.(cue, x, y);
  }

  private handle(event: SimEvent): void {
    switch (event.type) {
      case 'attack': {
        this.showAttack(event.attackerId, event.targetId, event.ranged);
        break;
      }
      case 'damage': {
        const view = this.get(event.unitId);
        if (!view) break;
        view.hit(event.hpRatio);
        if (view.isStructure) this.hitAt.set(event.unitId, this.scene.time.now);
        if (view.isStructure) this.config.fx.debris(view.bodyCenter.x, view.bodyCenter.y, 3);
        else this.config.fx.hit(view.x, view.y - 24, event.effective ? effectiveHitColor : 0xffffff);
        if (!view.isStructure) this.emotes.hurt(event.unitId);
        this.cue(view.isStructure ? 'structureHit' : 'hit', view.x, view.y);
        this.config.onHurt?.(view.team, view.x, view.y, view.isStructure);
        break;
      }
      case 'splash': {
        const p = gridToWorld(event.at.col, event.at.row);
        this.config.fx.splash(p.x, p.y, event.radius, this.config.teamColors[event.team]);
        this.cue('splash', p.x, p.y);
        break;
      }
      case 'debuff': {
        event.unitIds.slice(0, 3).forEach((id) => this.views.get(id)?.showBuff(false, 0xc59bff));
        break;
      }
      case 'heal': {
        event.unitIds.forEach((id) => {
          const view = this.views.get(id);
          if (view) this.config.fx.heal(view.x, view.y - 30);
        });
        this.emotes.healed(event.unitIds.filter((id) => this.views.has(id)));
        const first = this.views.get(event.unitIds[0] ?? '');
        if (first) this.cue('heal', first.x, first.y);
        break;
      }
      case 'repair': {
        const structure = this.structures.get(event.structureId);
        if (!structure) break;
        this.views.get(event.unitId)?.attack(1);
        const { x, y } = structure.bodyCenter;
        if (event.done) this.repairingAt.delete(event.structureId);
        else this.repairingAt.set(event.structureId, this.scene.time.now);
        if (!event.done) {
          this.config.fx.heal(x + (Math.random() - 0.5) * 30, y);
          break;
        }
        const now = this.scene.time.now;
        if (now - (this.repairedAt.get(event.structureId) ?? -Infinity) < 1500) break;
        this.repairedAt.set(event.structureId, now);
        this.config.fx.sparkle(x, y - 20, 0x9fffe0, 1.3);
        this.cue('repaired', x, y);
        this.config.onRepaired?.(event.structureId, structure.team);
        break;
      }
      case 'death': {
        const killerTeam: Team | null = event.killer;
        const structure = this.structures.get(event.unitId);
        if (structure) {
          this.structures.delete(event.unitId);
          this.config.fx.collapse(structure.bodyCenter.x, structure.y, this.config.teamColors[structure.team]);
          structure.collapse(() => undefined);
          this.cue('collapse', structure.x, structure.y);
          this.config.onDeath({ id: event.unitId, team: event.team, structure: true, killerTeam, at: { x: structure.x, y: structure.y }, temporary: false });
          break;
        }
        const view = this.views.get(event.unitId);
        if (!view) break;
        this.views.delete(event.unitId);
        this.emotes.died(event.unitId);
        this.showDeath(view);
        this.cue(view.role === 'tank' ? 'vehicleDeath' : 'death', view.x, view.y);
        this.config.onDeath({ id: event.unitId, team: event.team, structure: false, killerTeam, at: { x: view.x, y: view.y }, temporary: this.temporary.delete(event.unitId) });
        break;
      }
      default:
        break;
    }
  }
}
