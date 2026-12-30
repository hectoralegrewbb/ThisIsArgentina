import type Phaser from 'phaser';
import type { GameActions } from '../core/actions';
import type { EventBus, GameEvents } from '../core/events';
import { emptyStats, isPlaying, type GameState, type MatchStats, type Team } from '../core/gameState';
import { Alliances, perTeam } from '../core/teams';
import { computeLevel } from '../core/progression';
import { setBlocked } from '../core/pathfinding';
import type { Store } from '../core/store';
import { getBuilding, getLeader, type BuildingDef, type FactionDef, type LeaderDef } from '../factions';
import { hexToNumber } from '../factions/types';
import type { Footprint, MapLayout } from '../maps/layout';
import type { GridPoint, MapDef } from '../maps/types';
import { distance, type CombatRole } from '../units/battleSim';
import { commandCenterDef } from '../units/buildingInfo';
import { troopDef, type TroopKind } from '../units/troops';
import type { Army, ArmyDeath } from '../world/army';
import { gridToWorld } from '../world/isoMath';
import type { StrategicPoint } from '../world/strategicPoint';
import { textureKeys } from '../world/textureFactory';
import type { WorldFx } from '../world/worldFx';
import { AbilityRuntime } from './abilityRuntime';
import { gainedNotch, stepCapture, stepObjective, type CaptureState, type ObjectiveState, type Presence } from './capture';
import { EnemyAi, type AiCommand, type AiRelation, type AiWorld } from './enemyAi';
import { Rivalry } from './rivalry';
import { footprintAt, pickSpot, placementProblem, type PlacementWorld } from './placement';
import { ProductionQueue } from './productionQueue';
import { RelicRuntime } from './relicRuntime';
import type { RelicKind } from './relics';
import { noUpgrades, offerFor, roman, shopBonuses, upgradeById, type OwnedUpgrades, type UpgradeId } from './shop';
import { buildingTotals, cooldownScale } from './modifiers';
import { difficulties, incomePerSecond, levelUpgrades, matchRules, type DifficultyProfile } from './rules';

export interface MatchDirectorDeps {
  scene: Phaser.Scene;
  army: Army;
  layout: MapLayout;
  map: MapDef;
  store: Store<GameState>;
  actions: GameActions;
  events: EventBus<GameEvents>;
  factions: Record<Team, FactionDef>;
  teamColors: Record<Team, number>;
  /** Quién juega y con quién (1 contra 1 si falta). */
  alliances?: Alliances;
  fx: WorldFx;
  points: StrategicPoint[];
  /** Dónde está el ejército de un bando (la selección del jugador manda). */
  focus(team: Team): GridPoint;
}

interface BuildSite {
  footprint: Footprint;
  building: BuildingDef;
  structureId: string;
  /** 0..1 mientras está en obra; 1 terminado. */
  progress: number;
}

interface Side {
  queue: ProductionQueue;
  builds: BuildSite[];
  baseId: string;
  /** Solo el rival: la Influencia del jugador vive en el store. */
  wallet: number;
  /** Solo el rival: Influencia ganada en total (para su nivel). */
  earned: number;
  level: number;
  /** Solo el rival: cuándo vuelve a tener cada habilidad (segundos de partida). */
  readyAt: [number, number, number];
  /** Mejoras de la tienda compradas (las del jugador se copian del store). */
  upgrades: OwnedUpgrades;
  leader: LeaderDef;
}

const snapshotEvery = 0.15;
const incomeEvery = 1;
const baseAlertEvery = 12;
const incomeLabelEvery = 5;

/**
 * Reglas vivas de la partida: economía, colas de producción, obras, captura de puntos,
 * Casa Rosada, IA rival y fin de partida. La escena solo lo crea y lo avanza.
 */
export class MatchDirector {
  private readonly sides = new Map<Team, Side>();
  private readonly profile: DifficultyProfile;
  private readonly alliances: Alliances;
  private readonly ais = new Map<Team, EnemyAi>();
  private readonly rivalry: Rivalry;
  /** Bandos cuyo Centro de Mando cayó: sus tropas se rinden y no vuelven. */
  private readonly eliminated = new Set<Team>();
  private readonly abilities: AbilityRuntime;
  private readonly relics: RelicRuntime;
  private readonly captures: CaptureState[];
  private objective: ObjectiveState = { holder: null, held: 0 };
  private readonly objectiveCenter: GridPoint;
  private readonly stats: MatchStats = emptyStats();
  private elapsed = 0;
  private sinceIncome = 0;
  private sinceSnapshot = 0;
  private lastBaseAlert = -Infinity;
  private lastBaseHp = 1;
  private incomeBank = 0;
  private sinceIncomeLabel = 0;
  private unsubs: Array<() => void> = [];

  constructor(private readonly deps: MatchDirectorDeps) {
    const { layout, factions, army } = deps;
    const state = deps.store.getState();
    this.profile = difficulties[deps.store.getState().match.difficulty];
    this.alliances = deps.alliances ?? new Alliances();
    this.alliances.rivals.forEach((team) => this.ais.set(team, new EnemyAi(this.profile, deps.factions[team].aiMix)));
    this.rivalry = new Rivalry(this.alliances, perTeam((team) => deps.layout.rally[team]));
    this.captures = deps.points.map((point) => ({ owner: point.owner, progress: point.owner ? 1 : 0 }));
    const casa = layout.casaRosada;
    this.objectiveCenter = { col: casa.col + casa.w / 2, row: casa.row + casa.d / 2 };
    const side = (team: Team): Side => {
      const base = army.addStructure({
        team,
        def: commandCenterDef(factions[team]),
        footprint: layout.bases[team],
        textureKey: textureKeys.base(factions[team].id),
        progress: 1,
        tag: 'base',
      });
      return {
        queue: new ProductionQueue(),
        builds: [],
        baseId: base.unitId,
        wallet: matchRules.startingInfluence,
        earned: 0,
        level: 0,
        readyAt: [0, 0, 0],
        upgrades: noUpgrades(),
        leader: getLeader(factions[team].id, leaderOf(state, team)),
      };
    };
    this.alliances.seats.forEach((team) => this.sides.set(team, side(team)));
    this.alliances.seats.forEach((team) => this.applyLeader(team));
    this.abilities = new AbilityRuntime({
      scene: deps.scene,
      army,
      fx: deps.fx,
      layout,
      teamColors: deps.teamColors,
      accents: perTeam((team) => hexToNumber(factions[team].palette.accent)),
      foeOf: (team) => this.targetOf(team),
      now: () => this.elapsed,
      focus: (team) => deps.focus(team),
      structures: (team) => this.structuresOf(team),
      grant: (team, amount) => this.grant(team, amount),
      take: (team, amount) => this.take(team, amount),
      announce: (text, tone) => deps.actions.alert(text, tone),
    });
    this.relics = new RelicRuntime({
      scene: deps.scene,
      army,
      layout,
      map: deps.map,
      fx: deps.fx,
      actions: deps.actions,
      teamColors: deps.teamColors,
      grant: (team, amount) => this.grant(team, amount),
      now: () => this.elapsed,
      alliances: this.alliances,
      names: (team) => this.label(team),
    });
    this.unsubs.push(
      deps.events.on('productionQueued', ({ kind }) => this.side('player').queue.enqueue(kind, troopDef(factions.player, kind).buildTime)),
      deps.events.on('buildRequested', ({ buildingId, col, row }) => this.startBuilding('player', footprintAt({ col, row }), getBuilding(factions.player.id, buildingId))),
      deps.events.on('abilityCast', ({ abilityId }) => this.abilities.cast('player', abilityId)),
      deps.events.on('upgradeBought', () => {
        this.side('player').upgrades = { ...deps.store.getState().upgrades };
        this.applyShop('player');
      }),
      deps.store.select(
        (state) => state.level,
        (level, previous) => {
          for (let reached = previous + 1; reached <= level; reached += 1) this.applyUpgrade('player', reached);
        },
      ),
    );
    this.pushSnapshot();
  }

  destroy(): void {
    this.relics.destroy();
    this.unsubs.forEach((unsub) => unsub());
    this.unsubs = [];
  }

  get time(): number {
    return this.elapsed;
  }

  /** Modo de prueba: un recolectable a los pies de una tropa del jugador, y cómo van. */
  debugRelic(kind: RelicKind): boolean {
    return this.relics.spawnAtPlayer(kind);
  }

  relicMarks(): ReturnType<RelicRuntime['marks']> {
    return this.relics.marks();
  }

  relicStats(): ReturnType<RelicRuntime['stats']> {
    return this.relics.stats();
  }

  update(deltaMs: number): void {
    if (!isPlaying(this.deps.store.getState())) return;
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.elapsed += dt;
    this.stepIncome(dt);
    this.alive().forEach((team) => {
      this.stepProduction(team, dt);
      this.stepConstruction(team, dt);
    });
    this.stepPoints(dt);
    this.stepObjective(dt);
    this.relics.update(dt);
    this.ais.forEach((ai, team) => {
      if (!this.eliminated.has(team)) ai.update(dt, () => this.aiWorld(team)).forEach((command) => this.runAi(team, command));
    });
    this.watchBase();
    this.sinceSnapshot += dt;
    if (this.sinceSnapshot >= snapshotEvery) {
      this.sinceSnapshot = 0;
      this.pushSnapshot();
    }
  }

  /** La escena avisa cada baja (unidades y edificios). */
  onDeath({ id, team, structure, killerTeam, at, temporary }: ArmyDeath): void {
    if (structure) this.abilities.onStructureGone(id);
    if (!isPlaying(this.deps.store.getState())) return;
    if (killerTeam) this.rivalry.hit(team, killerTeam, this.elapsed);
    if (structure) return this.onStructureLost(id, team);
    if (temporary) return;
    if (team === 'player' && killerTeam) this.stats.losses += 1;
    if (killerTeam === 'player') {
      this.stats.kills += 1;
      this.deps.actions.gainResources(matchRules.killBounty, at.x, at.y);
      this.deps.fx.floatingText(at.x, at.y - 50, `+${matchRules.killBounty}`, '#9fd4ff');
    } else if (killerTeam && this.sides.has(killerTeam)) {
      this.grant(killerTeam, matchRules.killBounty);
    }
  }

  // ── Bandos ─────────────────────────────────────────────────────────

  private side(team: Team): Side {
    const side = this.sides.get(team);
    if (!side) throw new Error(`Sin asiento ${team}`);
    return side;
  }

  /** Bandos que siguen en pie. */
  private alive(): Team[] {
    return this.alliances.seats.filter((team) => !this.eliminated.has(team));
  }

  /** El rival al que hoy apunta un bando (sus oleadas y sus habilidades). */
  private targetOf(team: Team): Team {
    return this.rivalry.targetOf(team, (other) => !this.eliminated.has(other), this.elapsed);
  }

  /** "El rival" en el mano a mano; con más bandos, "Tu aliado" o el nombre de la facción. */
  private label(team: Team): string {
    if (team === 'player') return 'Vos';
    if (this.alliances.friendly('player', team)) return 'Tu aliado';
    return this.alliances.rivals.length > 1 ? this.deps.factions[team].name : 'El rival';
  }

  private toneOf(team: Team): 'good' | 'bad' {
    return this.alliances.hostile('player', team) ? 'bad' : 'good';
  }

  /** De quién es algo, mirado desde un bando de la IA. */
  private relation(viewer: Team, owner: Team | null): AiRelation | null {
    if (!owner) return null;
    if (owner === viewer) return 'self';
    return this.alliances.friendly(viewer, owner) ? 'ally' : 'foe';
  }

  // ── Habilidades y niveles ──────────────────────────────────────────

  /** Pasa las mejoras de la tienda a la simulación (daño, blindaje, velocidad). */
  private applyShop(team: Team): void {
    const { dmg, taken, speed } = shopBonuses(this.side(team).upgrades);
    this.deps.army.setTeamBonus(team, { dmg, taken, speed });
  }

  /** Ventajas del líder: vida y daño por rol, y la Influencia extra del arranque. */
  private applyLeader(team: Team): void {
    const { bonus, name, quote, icon } = this.side(team).leader;
    const roles = ['melee', 'ranged', 'tank'] as const;
    roles.forEach((role) => {
      const hp = bonus.hp?.[role] ?? 1;
      const dmg = bonus.dmg?.[role] ?? 1;
      if (hp !== 1 || dmg !== 1) this.deps.army.upgradeRole(team, role, hp, dmg);
    });
    const extra = bonus.startInfluence ?? 0;
    if (team !== 'player') {
      this.side(team).wallet += extra;
      return;
    }
    if (extra) this.deps.store.setState((state) => ({ influence: state.influence + extra }));
    this.deps.actions.alert(`${icon} ${name}: «${quote}»`, 'good');
  }

  /** Precio de las tropas y edificios: Ajuste del momento y líder. */
  private costScale(team: Team): number {
    return this.abilities.costScale(team) * (this.side(team).leader.bonus.cost ?? 1);
  }

  private cooldownScale(team: Team): number {
    return cooldownScale(this.side(team).leader, buildingTotals(this.workingStructures(team)).cooldown);
  }

  private shop(team: Team) {
    return shopBonuses(this.side(team).upgrades);
  }

  private grant(team: Team, amount: number): void {
    if (amount <= 0) return;
    if (team === 'player') {
      const base = this.baseWorld('player');
      this.deps.actions.gainResources(amount, base.x, base.y);
      return;
    }
    const side = this.sides.get(team);
    if (!side) return;
    side.wallet += amount;
    side.earned += amount;
    const level = Math.max(side.level, computeLevel(side.earned, this.ownedPoints(team)));
    for (let reached = side.level + 1; reached <= level; reached += 1) this.applyUpgrade(team, reached);
    side.level = level;
  }

  /** Saca Influencia a un bando (lo que tenga) y devuelve cuánto sacó. */
  private take(team: Team, amount: number): number {
    if (team !== 'player') {
      const side = this.sides.get(team);
      if (!side) return 0;
      const taken = Math.min(side.wallet, amount);
      side.wallet -= taken;
      return taken;
    }
    const state = this.deps.store.getState();
    const taken = Math.min(state.influence, amount);
    this.deps.store.setState({ influence: state.influence - taken });
    this.deps.actions.alert(`Te privatizaron ${taken} de Influencia`, 'bad');
    return taken;
  }

  private applyUpgrade(team: Team, level: number): void {
    const upgrade = levelUpgrades[level];
    if (!upgrade) return;
    this.deps.army.upgradeRole(team, upgrade.role, upgrade.hp, upgrade.dmg);
    const name = this.deps.factions[team].units[upgrade.role].name;
    if (team === 'player') this.deps.actions.alert(`Mejora: ${name} con más vida y daño`, 'good');
    else this.deps.actions.alert(`${this.label(team)} llegó a nivel ${level}`, this.toneOf(team));
  }

  /** La IA lanza una habilidad si la tiene desbloqueada y recargada. */
  private aiCast(team: Team, slot: number): void {
    const side = this.side(team);
    const ability = this.deps.factions[team].abilities[slot];
    if (!ability || side.level < ability.level || this.elapsed < side.readyAt[slot]) return;
    if (!this.abilities.cast(team, ability.id)) return;
    side.readyAt[slot] = this.elapsed + (ability.cooldownMs / 1000) * this.cooldownScale(team);
    this.deps.actions.alert(`${this.label(team)} usó ${ability.name}`, this.toneOf(team));
  }

  private structuresOf(team: Team): Array<{ id: string; isBase: boolean }> {
    const side = this.side(team);
    return [{ id: side.baseId, isBase: true }, ...side.builds.filter((site) => site.progress >= 1).map((site) => ({ id: site.structureId, isBase: false }))];
  }

  // ── Economía ───────────────────────────────────────────────────────

  /**
   * Edificios terminados y en pie que hoy trabajan para un bando (saboteados no;
   * privatizados cuentan para quien los tiene, con el efecto de su facción de origen).
   */
  private workingStructures(team: Team): BuildingDef[] {
    const working: BuildingDef[] = [];
    this.sides.forEach((owner) =>
      owner.builds.forEach((site) => {
        if (site.progress < 1) return;
        const unit = this.deps.army.simUnit(site.structureId);
        if (unit && unit.team === team && unit.disabled <= 0) working.push(site.building);
      }),
    );
    return working;
  }

  /** Influencia por segundo de edificios y líder. */
  private structureIncome(team: Team): number {
    return buildingTotals(this.workingStructures(team)).income + (this.side(team).leader.bonus.income ?? 0);
  }

  /** Velocidad de la cola: huelga la frena del todo; edificios, líder y tienda la apuran. */
  private productionSpeed(team: Team): number {
    const boost = buildingTotals(this.workingStructures(team)).production;
    return this.abilities.productionScale(team) * this.relics.productionScale(team) * (1 + boost) * (this.side(team).leader.bonus.production ?? 1) * this.shop(team).production;
  }

  private ownedPoints(team: Team): number {
    return this.captures.filter((capture) => capture.owner === team).length;
  }

  private stepIncome(dt: number): void {
    this.sinceIncome += dt;
    if (this.sinceIncome < incomeEvery) return;
    this.sinceIncome -= incomeEvery;
    const player = Math.round((incomePerSecond(this.ownedPoints('player'), this.structureIncome('player')) + this.shop('player').income) * this.abilities.incomeMult('player'));
    const base = this.baseWorld('player');
    this.deps.actions.gainResources(player, base.x, base.y);
    this.incomeBank += player;
    this.sinceIncomeLabel += incomeEvery;
    if (this.sinceIncomeLabel >= incomeLabelEvery) {
      this.deps.fx.floatingText(base.x, base.y - 90, `+${this.incomeBank} ✦`, '#9fd4ff');
      this.sinceIncomeLabel = 0;
      this.incomeBank = 0;
    }
    this.ais.forEach((_ai, team) => {
      if (this.eliminated.has(team)) return;
      const income = (incomePerSecond(this.ownedPoints(team), this.structureIncome(team)) + this.shop(team).income) * this.abilities.incomeMult(team);
      // El aliado del 2 vs 2 juega con la economía pareja; los rivales, con la de la dificultad.
      this.grant(team, income * (this.alliances.hostile('player', team) ? this.profile.incomeScale : 1));
    });
  }

  // ── Producción ─────────────────────────────────────────────────────

  private stepProduction(team: Team, dt: number): void {
    this.side(team).queue.step(dt, this.productionSpeed(team)).forEach((kind) => this.spawnFromBase(team, kind));
  }

  private spawnFromBase(team: Team, kind: TroopKind): void {
    const { army, layout, fx, teamColors } = this.deps;
    const exit = layout.rally[team];
    // Sale por el lado del rally que mira a la base, sea cual sea su esquina.
    const base = layout.bases[team];
    const away = { col: Math.sign(exit.col - (base.col + base.w / 2)), row: Math.sign(exit.row - (base.row + base.d / 2)) };
    const view = army.spawn(team, kind, { col: exit.col - away.col * 0.75, row: exit.row - away.row * 0.75 });
    view.popIn();
    fx.puff(view.x, view.y, 0xe8e2d4, 0.8);
    fx.sparkle(view.x, view.y - 24, teamColors[team], 0.8);
    const spot = { col: exit.col + (Math.random() - 0.5) * 3, row: exit.row + (Math.random() - 0.5) * 3 };
    if (team === 'player') {
      this.stats.produced += 1;
      army.issue([view.unitId], 'move', spot, null, 'player');
    } else {
      army.issue([view.unitId], 'guard', spot, null, team);
    }
  }

  // ── Obras ──────────────────────────────────────────────────────────

  private freeSlots(team: Team): number {
    return Math.max(0, matchRules.maxStructures - this.side(team).builds.length);
  }

  /** Lo que hace falta para validar un lugar de obra (jugador e IA usan las mismas reglas). */
  placementWorld(team: Team): PlacementWorld {
    const { layout } = this.deps;
    const base = layout.bases[team];
    return {
      nav: layout.nav,
      team,
      base: { col: base.col + base.w / 2, row: base.row + base.d / 2 },
      structures: this.side(team).builds.map(({ footprint }) => ({ col: footprint.col + footprint.w / 2, row: footprint.row + footprint.d / 2 })),
      left: this.freeSlots(team),
      keepClear: this.deps.points.map((point) => ({ col: point.col + 0.5, row: point.row + 0.5 })),
    };
  }

  private startBuilding(team: Team, footprint: Footprint, building: BuildingDef): boolean {
    if (placementProblem(this.placementWorld(team), footprint)) return false;
    const { army, layout, fx, teamColors } = this.deps;
    const view = army.addStructure({
      team,
      def: building,
      footprint,
      textureKey: textureKeys.building(building.id),
      progress: 0,
      heal: building.effect.heal ?? null,
      tag: 'obra',
    });
    this.side(team).builds.push({ footprint, building, structureId: view.unitId, progress: 0 });
    setBlocked(layout.nav, footprint.col, footprint.row, true);
    fx.puff(view.x, view.y, 0xd8c8a8, 1.4);
    fx.burst(view.x, view.y - 10, [0xd4a83a, 0xffffff, teamColors[team]], 10, 'softDot');
    if (team === 'player') this.pushSnapshot();
    return true;
  }

  private stepConstruction(team: Team, dt: number): void {
    this.side(team).builds.forEach((site) => {
      if (site.progress >= 1) return;
      const delta = Math.min(1 - site.progress, dt / site.building.buildTime);
      site.progress += delta;
      this.deps.army.advanceConstruction(site.structureId, site.progress, delta);
      if (site.progress < 1) return;
      const done = this.deps.army.get(site.structureId);
      if (done) this.deps.fx.sparkle(done.x, done.y - 40, 0xffe7a3, 1.6);
      if (team === 'player') {
        this.stats.built += 1;
        this.deps.actions.alert(`${site.building.name}: ¡lista!`, 'good');
      }
    });
  }

  private onStructureLost(id: string, diedAs: Team): void {
    const fallen = [...this.sides.entries()].find(([, side]) => side.baseId === id)?.[0];
    if (fallen) return this.onBaseLost(fallen);
    // Un edificio privatizado muere con el color prestado: el lugar es de su dueño original.
    const team = [...this.sides.entries()].find(([, side]) => side.builds.some((site) => site.structureId === id))?.[0] ?? diedAs;
    if (!this.sides.has(team) || this.eliminated.has(team)) return;
    const builds = this.side(team).builds;
    const index = builds.findIndex((candidate) => candidate.structureId === id);
    if (index < 0) return;
    const [site] = builds.splice(index, 1);
    setBlocked(this.deps.layout.nav, site.footprint.col, site.footprint.row, false);
    const name = site.building.name;
    if (team === 'player') {
      this.deps.actions.alert(`Perdiste ${name}`, 'bad');
    } else if (this.alliances.hostile('player', team)) {
      this.stats.destroyed += 1;
      this.deps.actions.alert(this.alliances.rivals.length > 1 ? `¡Cayó ${name} de ${this.label(team)}!` : `¡Cayó ${name} del rival!`, 'good');
    } else {
      this.deps.actions.alert(`Tu aliado perdió ${name}`, 'bad');
    }
    this.pushSnapshot();
  }

  /**
   * Cayó un Centro de Mando. El tuyo: perdiste. El de un bot: ese bando se rinde (sus tropas se
   * retiran y sus obras se desarman) y, si no queda ningún rival en pie, ganaste.
   */
  private onBaseLost(team: Team): void {
    if (team === 'player') {
      this.deps.actions.endMatch('lost', 'base');
      this.pushSnapshot();
      return;
    }
    if (this.eliminated.has(team)) return;
    this.eliminated.add(team);
    const foesLeft = this.alliances.foesOf('player').some((foe) => !this.eliminated.has(foe));
    if (!foesLeft) {
      this.deps.actions.endMatch('won', 'base');
      this.pushSnapshot();
      return;
    }
    [...this.side(team).builds].forEach((site) => this.deps.army.removeStructure(site.structureId));
    this.deps.army.ids(team).forEach((unitId) => this.deps.army.dismiss(unitId));
    if (this.alliances.hostile('player', team)) {
      this.stats.destroyed += 1;
      this.deps.actions.alert(`¡${this.label(team)} quedó afuera!`, 'good');
    } else {
      this.deps.actions.alert('Cayó tu aliado: ahora te toca sostener el frente solo', 'bad');
    }
    this.pushSnapshot();
  }

  // ── Puntos y Casa Rosada ───────────────────────────────────────────

  private presenceAround(center: GridPoint, radius: number): Presence {
    const presence: Presence = {};
    for (const unit of this.deps.army.simUnits()) {
      if (unit.isStatic || unit.hp <= 0 || this.eliminated.has(unit.team)) continue;
      if (distance(unit.pos, center) <= radius) presence[unit.team] = (presence[unit.team] ?? 0) + 1;
    }
    return presence;
  }

  private stepPoints(dt: number): void {
    this.deps.points.forEach((point, index) => {
      const center = { col: point.col + 0.5, row: point.row + 0.5 };
      const { state, event } = stepCapture(this.captures[index], this.presenceAround(center, matchRules.captureRadius), dt, this.alliances);
      const previous = this.captures[index].owner;
      if (gainedNotch(this.captures[index], state, 'player')) this.deps.actions.feel('capturing');
      this.captures[index] = state;
      point.setProgress(state.progress, state.owner ?? state.claimant ?? null);
      if (!event) return;
      point.setOwner(state.owner);
      const name = this.deps.map.strategicPoints[index]?.name ?? 'Punto';
      const world = gridToWorld(center.col, center.row);
      this.deps.fx.shockwave(world.x, world.y, state.owner ? this.deps.teamColors[state.owner] : 0xffffff);
      this.deps.actions.pointChanged(name, state.owner, previous);
      if (state.owner === 'player') {
        this.stats.captured += 1;
        this.deps.fx.burst(world.x, world.y - 40, [this.deps.teamColors.player, 0xffffff, 0xf6c445], 14);
        this.deps.fx.sparkle(world.x, world.y - 40, 0xffe7a3, 1.4);
      }
      this.deps.actions.setControlledPoints(this.ownedPoints('player'));
    });
  }

  private stepObjective(dt: number): void {
    const presence = this.presenceAround(this.objectiveCenter, matchRules.objectiveRadius);
    const { state, event } = stepObjective(this.objective, presence, dt, this.alliances);
    this.objective = state;
    const name = this.deps.map.objective.name;
    if (event === 'taken' && state.holder) {
      this.deps.actions.alert(state.holder === 'player' ? `¡Tomaste ${name}! Aguantá 30 s` : `${this.label(state.holder)} tomó ${name}`, this.toneOf(state.holder));
    } else if (event === 'won' && state.holder) {
      this.deps.actions.endMatch(this.alliances.friendly('player', state.holder) ? 'won' : 'lost', 'objective');
      this.pushSnapshot();
    }
  }

  // ── IA (rivales y aliado) ──────────────────────────────────────────

  private aiWorld(team: Team): AiWorld {
    const units = this.deps.army.simUnits();
    const own = units.filter((unit) => unit.team === team && !unit.isStatic);
    const side = this.side(team);
    const faction = this.deps.factions[team];
    const price = (cost: number) => Math.round(cost * this.costScale(team));
    const { rally } = this.deps.layout;
    return {
      time: this.elapsed,
      influence: side.wallet,
      population: own.filter((unit) => !this.deps.army.isTemporary(unit.id)).length,
      populationCap: this.shop(team).populationCap,
      queueLength: side.queue.length,
      level: side.level,
      altCosts: { melee: price(faction.extras.melee.cost), ranged: price(faction.extras.ranged.cost), tank: price(faction.extras.tank.cost) },
      costs: { melee: price(faction.units.melee.cost), ranged: price(faction.units.ranged.cost), tank: price(faction.units.tank.cost) },
      structureCost: price(this.nextAiBuilding(team).cost),
      canBuild: this.freeSlots(team) > 0,
      structures: side.builds.length,
      units: own.map((unit) => ({ id: unit.id, role: unit.role as CombatRole, pos: unit.pos, idle: this.deps.army.isIdle(unit.id) })),
      foes: units.filter((unit) => !unit.isStatic && this.alliances.hostile(team, unit.team)).map((unit) => unit.pos),
      points: this.deps.points.map((point, index) => ({ pos: { col: point.col + 0.5, row: point.row + 0.5 }, owner: this.relation(team, this.captures[index].owner) })),
      home: rally[team],
      foeHome: rally[this.targetOf(team)],
      allyHomes: this.alliances.alliesOf(team).filter((ally) => !this.eliminated.has(ally)).map((ally) => rally[ally]),
      objective: this.objectiveCenter,
      objectiveHolder: this.relation(team, this.objective.holder),
      abilities: faction.abilities.map((ability, slot) => ({
        ready: side.level >= ability.level && this.elapsed >= side.readyAt[slot],
        use: ability.aiUse,
      })),
      upgradesOwned: Object.values(side.upgrades).reduce((sum, tier) => sum + tier, 0),
      upgrades: (Object.keys(side.upgrades) as UpgradeId[]).flatMap((id) => {
        const offer = offerFor(upgradeById[id], side.upgrades, side.level, Infinity);
        return offer.status === 'available' ? [{ id, cost: offer.cost }] : [];
      }),
      engaged: own.filter((unit) => unit.targetId && !this.deps.army.simUnit(unit.targetId)?.isStatic).length,
    };
  }

  private runAi(team: Team, command: AiCommand): void {
    const side = this.side(team);
    const faction = this.deps.factions[team];
    if (command.type === 'cast') return this.aiCast(team, command.slot);
    if (command.type === 'upgrade') return this.aiUpgrade(team, command.id);
    if (command.type === 'produce') {
      const kind: TroopKind = command.alt ? `${command.role}Alt` : command.role;
      const def = troopDef(faction, kind);
      const cost = Math.round(def.cost * this.costScale(team));
      if (side.wallet < cost) return;
      side.wallet -= cost;
      side.queue.enqueue(kind, def.buildTime);
      return;
    }
    if (command.type === 'build') {
      const building = this.nextAiBuilding(team);
      const cost = Math.round(building.cost * this.costScale(team));
      if (side.wallet < cost) return;
      const spot = pickSpot(this.placementWorld(team), this.deps.layout.buildSlots[team], this.deps.layout.rally[team]);
      if (spot && this.startBuilding(team, spot, building)) side.wallet -= cost;
      return;
    }
    const foe = this.targetOf(team);
    const atBase = command.reason === 'wave' && distance(command.point, this.deps.layout.rally[foe]) < 1;
    this.deps.army.issue(command.ids, 'attack', command.point, atBase ? this.side(foe).baseId : null, team);
    if (command.reason !== 'wave') return;
    if (foe === 'player') this.deps.actions.alert(this.alliances.rivals.length > 1 ? `¡${this.label(team)} te manda una oleada!` : '¡Se viene una oleada rival!', 'bad');
    else if (this.alliances.friendly('player', team)) this.deps.actions.alert('Tu aliado sale a atacar', 'good');
  }

  /** La IA va levantando sus tres edificios en orden, sin repetir mientras le falte alguno. */
  private nextAiBuilding(team: Team): BuildingDef {
    const { buildings } = this.deps.factions[team];
    return buildings.find((building) => !this.side(team).builds.some((site) => site.building.id === building.id)) ?? buildings[0];
  }

  private aiUpgrade(team: Team, id: UpgradeId): void {
    const side = this.side(team);
    const offer = offerFor(upgradeById[id], side.upgrades, side.level, side.wallet);
    if (offer.status !== 'available') return;
    side.wallet -= offer.cost;
    side.upgrades = { ...side.upgrades, [id]: offer.tier };
    this.applyShop(team);
    // Con varios bots, cada compra sería ruido: solo se avisa en el mano a mano.
    if (this.alliances.rivals.length === 1) this.deps.actions.alert(`El rival compró ${offer.upgrade.name} ${roman(offer.tier)}`, 'bad');
  }

  // ── Avisos y snapshot ──────────────────────────────────────────────

  private watchBase(): void {
    const base = this.deps.army.simUnit(this.side('player').baseId);
    if (!base) return;
    const ratio = base.hp / base.maxHp;
    if (ratio < this.lastBaseHp - 0.001 && this.elapsed - this.lastBaseAlert > baseAlertEvery) {
      this.lastBaseAlert = this.elapsed;
      this.deps.actions.alert('¡Atacan tu Centro de Mando!', 'bad');
    }
    this.lastBaseHp = ratio;
  }

  private baseWorld(team: Team): { x: number; y: number } {
    const f = this.deps.layout.bases[team];
    return gridToWorld(f.col + f.w / 2, f.row + f.d / 2);
  }

  private baseRatio(team: Team): number {
    const base = this.deps.army.simUnit(this.side(team).baseId);
    return base && !this.eliminated.has(team) ? base.hp / base.maxHp : 0;
  }

  private pushSnapshot(): void {
    const { store } = this.deps;
    const state = store.getState();
    const queue = this.side('player').queue;
    store.setState({
      match: {
        ...state.match,
        elapsed: this.elapsed,
        objective: { holder: this.objective.holder, ratio: Math.min(1, this.objective.held / matchRules.objectiveSeconds) },
        bases: Object.fromEntries(this.alliances.seats.map((team) => [team, this.baseRatio(team)])),
        stats: { ...this.stats },
      },
      production: { queue: queue.kinds, progress: queue.progress, buildSlotsFree: this.freeSlots('player'), paused: this.abilities.isPaused('player') },
      costScale: this.costScale('player'),
      cooldownScale: this.cooldownScale('player'),
    });
  }

  /** Para el E2E y depuración: cierra la partida al instante. */
  baseIdOf(team: Team): string {
    return this.side(team).baseId;
  }

  forceEnd(phase: 'won' | 'lost'): void {
    this.deps.actions.endMatch(phase, 'base');
    this.pushSnapshot();
  }

}

/** Líder de cada asiento según lo elegido en la pantalla de inicio. */
function leaderOf(state: GameState, team: Team): string {
  if (team === 'player') return state.leaderId;
  if (team === 'enemy') return state.enemyLeaderId;
  return state.seats[team]?.leaderId ?? '';
}
