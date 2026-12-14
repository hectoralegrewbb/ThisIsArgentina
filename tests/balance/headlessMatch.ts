import type { Team } from '../../src/core/gameState';
import { setBlocked } from '../../src/core/pathfinding';
import { computeLevel } from '../../src/core/progression';
import { createRng } from '../../src/core/rng';
import { Alliances, modes } from '../../src/core/teams';
import { getLeader, type BuildingDef, type FactionDef, type LeaderDef } from '../../src/factions';
import { getMatchMap } from '../../src/maps';
import { buildLayout, type Footprint } from '../../src/maps/layout';
import type { GridPoint } from '../../src/maps/types';
import { stepCapture, stepObjective, type CaptureState, type ObjectiveState, type Presence } from '../../src/match/capture';
import { EnemyAi, type AiCommand, type AiWorld } from '../../src/match/enemyAi';
import { buildingTotals, cooldownScale } from '../../src/match/modifiers';
import { pickSpot, placementProblem, type PlacementWorld } from '../../src/match/placement';
import { ProductionQueue } from '../../src/match/productionQueue';
import { difficulties, incomePerSecond, levelUpgrades, matchRules, type Difficulty } from '../../src/match/rules';
import { noUpgrades, offerFor, shopBonuses, upgradeById, type OwnedUpgrades, type UpgradeId } from '../../src/match/shop';
import { BattleSim, distance, type CombatRole } from '../../src/units/battleSim';
import { commandCenterDef } from '../../src/units/buildingInfo';
import { kindRole, kindsOfRole, troopDef, troopKinds, type TroopKind } from '../../src/units/troops';
import type { UnitDef } from '../../src/units/types';
import { HeadlessAbilities } from './headlessAbilities';

/**
 * Partida 1 contra 1 completa sin Phaser, para medir el balance de facciones (GDD §6.12):
 * las dos puntas las maneja la misma IA del juego, con líder, habilidades N1–N3, tienda,
 * edificios, mejoras de nivel, puntos y Casa Rosada, igual que `MatchDirector`.
 * Lo único que no está son los recolectables (caen en lugares parejos para los dos).
 */
export interface Seat {
  faction: FactionDef;
  leaderId: string;
}

export interface MatchResult {
  winner: 'player' | 'enemy' | null;
  reason: 'base' | 'objective' | 'timeout';
  duration: number;
  casts: Record<'player' | 'enemy', number>;
  upgrades: Record<'player' | 'enemy', number>;
  levels: Record<'player' | 'enemy', number>;
}

interface Side {
  faction: FactionDef;
  leader: LeaderDef;
  ai: EnemyAi;
  queue: ProductionQueue;
  baseId: string;
  wallet: number;
  earned: number;
  level: number;
  readyAt: number[];
  upgrades: OwnedUpgrades;
  builds: Array<{ footprint: Footprint; building: BuildingDef; id: string; progress: number }>;
  defs: Record<TroopKind, UnitDef>;
  casts: number;
}

const dt = 0.05;
const seats = ['player', 'enemy'] as const;

export interface MatchOptions {
  difficulty?: Difficulty;
  maxSeconds?: number;
  /** false: la Casa Rosada no define (partida larga, donde pesan N2, N3 y la tienda). */
  objectiveWins?: boolean;
  /** Para aislar cuánto pesa cada sistema: apagar habilidades, líderes, tienda o edificios. */
  without?: Array<'abilities' | 'leaders' | 'shop' | 'buildings'>;
}

export function playMatch(a: Seat, b: Seat, seed: number, mapId: string, options: MatchOptions = {}): MatchResult {
  const { difficulty = 'normal', maxSeconds = 900, objectiveWins = true, without = [] } = options;
  const off = new Set(without);
  const rng = createRng(seed);
  const alliances = new Alliances(modes.duel);
  const map = getMatchMap(mapId, 'duel');
  const layout = buildLayout(map, true, alliances.seats);
  const sim = new BattleSim(layout.nav, layout.rally, alliances);
  const profile = difficulties[difficulty];
  const sides = new Map<Team, Side>();
  const agenda: Array<{ at: number; run: () => void }> = [];
  let time = 0;
  let counter = 0;
  const side = (team: Team): Side => sides.get(team)!;
  const foeOf = (team: Team): Team => (team === 'player' ? 'enemy' : 'player');

  [a, b].forEach((seat, i) => {
    const team = seats[i];
    const f = layout.bases[team];
    const baseId = `${team}-base`;
    sim.addStructure({ id: baseId, team, def: commandCenterDef(seat.faction), center: { col: f.col + f.w / 2, row: f.row + f.d / 2 }, radius: (Math.max(f.w, f.d) / 2) * 1.05 });
    const leader: LeaderDef = off.has('leaders') ? { ...getLeader(seat.faction.id, seat.leaderId), bonus: {} } : getLeader(seat.faction.id, seat.leaderId);
    const defs = Object.fromEntries(troopKinds.map((kind) => {
      const def = troopDef(seat.faction, kind);
      const role = kindRole(kind);
      return [kind, { ...def, hp: Math.round(def.hp * (leader.bonus.hp?.[role] ?? 1)), dmg: Math.round(def.dmg * (leader.bonus.dmg?.[role] ?? 1)) }];
    })) as Record<TroopKind, UnitDef>;
    sides.set(team, {
      faction: seat.faction,
      leader,
      ai: new EnemyAi(profile, seat.faction.aiMix),
      queue: new ProductionQueue(),
      baseId,
      wallet: matchRules.startingInfluence + (leader.bonus.startInfluence ?? 0),
      earned: 0,
      level: 0,
      readyAt: [0, 0, 0],
      upgrades: noUpgrades(),
      builds: [],
      defs,
      casts: 0,
    });
  });

  const points = map.strategicPoints.map((point) => ({ col: point.col + 0.5, row: point.row + 0.5 }));
  let captures: CaptureState[] = points.map(() => ({ owner: null, progress: 0 }));
  let objective: ObjectiveState = { holder: null, held: 0 };
  const casa = layout.casaRosada;
  const objectiveCenter = { col: casa.col + casa.w / 2, row: casa.row + casa.d / 2 };
  const owned = (team: Team): number => captures.filter((capture) => capture.owner === team).length;

  const levelUp = (team: Team, level: number): void => {
    const upgrade = levelUpgrades[level];
    if (!upgrade) return;
    const s = side(team);
    kindsOfRole(upgrade.role).forEach((kind) => {
      const def = s.defs[kind];
      s.defs[kind] = { ...def, hp: Math.round(def.hp * upgrade.hp), dmg: Math.round(def.dmg * upgrade.dmg) };
      sim.upgrade(team, def.id, upgrade.hp, upgrade.dmg);
    });
  };
  const grant = (team: Team, amount: number): void => {
    if (amount <= 0) return;
    const s = side(team);
    s.wallet += amount;
    s.earned += amount;
    const level = Math.max(s.level, computeLevel(s.earned, owned(team)));
    for (let reached = s.level + 1; reached <= level; reached += 1) levelUp(team, reached);
    s.level = level;
  };
  const take = (team: Team, amount: number): number => {
    const taken = Math.min(side(team).wallet, amount);
    side(team).wallet -= taken;
    return taken;
  };
  const structuresOf = (team: Team) => [{ id: side(team).baseId, isBase: true }, ...side(team).builds.filter((site) => site.progress >= 1).map((site) => ({ id: site.id, isBase: false }))];
  const focus = (team: Team): GridPoint => {
    const mobile = sim.all().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0);
    const engaged = mobile.filter((unit) => unit.targetId);
    const pool = engaged.length ? engaged : mobile;
    if (!pool.length) return layout.rally[team];
    const sum = pool.reduce((acc, unit) => ({ col: acc.col + unit.pos.col, row: acc.row + unit.pos.row }), { col: 0, row: 0 });
    return { col: sum.col / pool.length, row: sum.row / pool.length };
  };
  const abilities = new HeadlessAbilities({
    sim,
    layout,
    now: () => time,
    later: (seconds, run) => agenda.push({ at: time + seconds, run }),
    focus,
    foeOf,
    structures: structuresOf,
    defOf: (team, role) => side(team).defs[role],
    grant,
    take,
  });

  const working = (team: Team): BuildingDef[] => {
    const out: BuildingDef[] = [];
    sides.forEach((owner) => owner.builds.forEach((site) => {
      const unit = sim.get(site.id);
      if (site.progress >= 1 && unit && unit.team === team && unit.disabled <= 0) out.push(site.building);
    }));
    return out;
  };
  const shop = (team: Team) => shopBonuses(side(team).upgrades);
  const costScale = (team: Team): number => abilities.costScale(team) * (side(team).leader.bonus.cost ?? 1);
  const productionSpeed = (team: Team): number =>
    abilities.productionScale(team) * (1 + buildingTotals(working(team)).production) * (side(team).leader.bonus.production ?? 1) * shop(team).production;
  const income = (team: Team): number =>
    (incomePerSecond(owned(team), buildingTotals(working(team)).income + (side(team).leader.bonus.income ?? 0)) + shop(team).income) * abilities.incomeMult(team);
  const nextBuilding = (team: Team): BuildingDef => side(team).faction.buildings.find((building) => !side(team).builds.some((site) => site.building.id === building.id)) ?? side(team).faction.buildings[0];
  const placementWorld = (team: Team): PlacementWorld => {
    const base = layout.bases[team];
    return {
      nav: layout.nav,
      team,
      base: { col: base.col + base.w / 2, row: base.row + base.d / 2 },
      structures: side(team).builds.map(({ footprint }) => ({ col: footprint.col + footprint.w / 2, row: footprint.row + footprint.d / 2 })),
      left: Math.max(0, matchRules.maxStructures - side(team).builds.length),
      keepClear: points,
    };
  };

  const aiWorld = (team: Team): AiWorld => {
    const s = side(team);
    const own = sim.all().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0);
    const price = (cost: number): number => Math.round(cost * costScale(team));
    return {
      time,
      influence: s.wallet,
      population: own.filter((unit) => !abilities.temporary.has(unit.id)).length,
      populationCap: shop(team).populationCap,
      queueLength: s.queue.length,
      level: s.level,
      costs: { melee: price(s.defs.melee.cost), ranged: price(s.defs.ranged.cost), tank: price(s.defs.tank.cost) },
      altCosts: { melee: price(s.defs.meleeAlt.cost), ranged: price(s.defs.rangedAlt.cost), tank: price(s.defs.tankAlt.cost) },
      structureCost: price(nextBuilding(team).cost),
      canBuild: !off.has('buildings') && s.builds.length < matchRules.maxStructures,
      structures: s.builds.length,
      units: own.map((unit) => ({ id: unit.id, role: unit.role as CombatRole, pos: unit.pos, idle: sim.isIdle(unit.id) })),
      foes: sim.all().filter((unit) => !unit.isStatic && unit.hp > 0 && unit.team === foeOf(team)).map((unit) => unit.pos),
      points: points.map((pos, i) => ({ pos, owner: !captures[i].owner ? null : captures[i].owner === team ? 'self' : 'foe' })),
      home: layout.rally[team],
      foeHome: layout.rally[foeOf(team)],
      allyHomes: [],
      objective: objectiveCenter,
      objectiveHolder: !objective.holder ? null : objective.holder === team ? 'self' : 'foe',
      abilities: off.has('abilities') ? [] : s.faction.abilities.map((ability, slot) => ({ ready: s.level >= ability.level && time >= s.readyAt[slot], use: ability.aiUse })),
      upgradesOwned: Object.values(s.upgrades).reduce((sum, tier) => sum + tier, 0),
      upgrades: off.has('shop') ? [] : (Object.keys(s.upgrades) as UpgradeId[]).flatMap((id) => {
        const offer = offerFor(upgradeById[id], s.upgrades, s.level, Infinity);
        return offer.status === 'available' ? [{ id, cost: offer.cost }] : [];
      }),
      engaged: own.filter((unit) => unit.targetId && !sim.get(unit.targetId)?.isStatic).length,
    };
  };

  const runAi = (team: Team, command: AiCommand): void => {
    const s = side(team);
    if (command.type === 'cast') {
      const ability = s.faction.abilities[command.slot];
      if (!ability || s.level < ability.level || time < s.readyAt[command.slot] || !abilities.cast(team, ability.id)) return;
      s.casts += 1;
      s.readyAt[command.slot] = time + (ability.cooldownMs / 1000) * cooldownScale(s.leader, buildingTotals(working(team)).cooldown);
    } else if (command.type === 'upgrade') {
      const offer = offerFor(upgradeById[command.id], s.upgrades, s.level, s.wallet);
      if (offer.status !== 'available') return;
      s.wallet -= offer.cost;
      s.upgrades = { ...s.upgrades, [command.id]: offer.tier };
      const { dmg, taken, speed } = shopBonuses(s.upgrades);
      sim.setTeamBonus(team, { dmg, taken, speed });
    } else if (command.type === 'produce') {
      const kind = (command.alt ? `${command.role}Alt` : command.role) as TroopKind;
      const cost = Math.round(s.defs[kind].cost * costScale(team));
      if (s.wallet < cost) return;
      s.wallet -= cost;
      s.queue.enqueue(kind, s.defs[kind].buildTime);
    } else if (command.type === 'build') {
      const building = nextBuilding(team);
      const cost = Math.round(building.cost * costScale(team));
      const spot = pickSpot(placementWorld(team), layout.buildSlots[team], layout.rally[team]);
      if (s.wallet < cost || !spot || placementProblem(placementWorld(team), spot)) return;
      s.wallet -= cost;
      counter += 1;
      const id = `${team}-obra-${counter}`;
      sim.addStructure({ id, team, def: building, center: { col: spot.col + spot.w / 2, row: spot.row + spot.d / 2 }, radius: (Math.max(spot.w, spot.d) / 2) * 1.05, hp: building.hp * 0.1, heal: building.effect.heal ?? null });
      sim.setDormant(id, true);
      setBlocked(layout.nav, spot.col, spot.row, true);
      s.builds.push({ footprint: spot, building, id, progress: 0 });
    } else {
      const atBase = command.reason === 'wave' && distance(command.point, layout.rally[foeOf(team)]) < 1;
      sim.issue(command.ids, 'attack', command.point, atBase ? side(foeOf(team)).baseId : null);
    }
  };

  const spawn = (team: Team, kind: TroopKind): void => {
    const exit = layout.rally[team];
    const base = layout.bases[team];
    const away = { col: Math.sign(exit.col - (base.col + base.w / 2)), row: Math.sign(exit.row - (base.row + base.d / 2)) };
    counter += 1;
    const id = `${team}-${counter}`;
    sim.addUnit({ id, team, def: side(team).defs[kind], pos: { col: exit.col - away.col * 0.75, row: exit.row - away.row * 0.75 } });
    sim.issue([id], 'guard', { col: exit.col + (rng() - 0.5) * 3, row: exit.row + (rng() - 0.5) * 3 }, null);
  };

  const presence = (center: GridPoint, radius: number): Presence => {
    const out: Presence = {};
    for (const unit of sim.all()) if (!unit.isStatic && unit.hp > 0 && distance(unit.pos, center) <= radius) out[unit.team] = (out[unit.team] ?? 0) + 1;
    return out;
  };

  let winner: MatchResult['winner'] = null;
  let reason: MatchResult['reason'] = 'timeout';
  let sinceIncome = 0;
  while (!winner && time < maxSeconds) {
    time += dt;
    agenda.sort((x, y) => x.at - y.at);
    while (agenda.length && agenda[0].at <= time) agenda.shift()!.run();
    for (const event of sim.step(dt)) {
      if (event.type !== 'death') continue;
      if (event.structure) {
        abilities.onStructureGone(event.unitId);
        const fallen = seats.find((team) => side(team).baseId === event.unitId);
        if (fallen) {
          winner = foeOf(fallen) as 'player' | 'enemy';
          reason = 'base';
          break;
        }
        sides.forEach((owner) => {
          const index = owner.builds.findIndex((site) => site.id === event.unitId);
          if (index < 0) return;
          const [site] = owner.builds.splice(index, 1);
          setBlocked(layout.nav, site.footprint.col, site.footprint.row, false);
        });
      } else if (abilities.temporary.delete(event.unitId)) {
        continue;
      } else if (event.killer && sides.has(event.killer)) grant(event.killer, matchRules.killBounty);
    }
    if (winner) break;
    sinceIncome += dt;
    if (sinceIncome >= 1) {
      sinceIncome -= 1;
      seats.forEach((team) => grant(team, income(team) * profile.incomeScale));
    }
    seats.forEach((team) => {
      const s = side(team);
      s.queue.step(dt, productionSpeed(team)).forEach((kind) => spawn(team, kind));
      s.builds.forEach((site) => {
        if (site.progress >= 1) return;
        const delta = Math.min(1 - site.progress, dt / site.building.buildTime);
        site.progress += delta;
        const unit = sim.get(site.id);
        if (unit) sim.restore(site.id, unit.maxHp * 0.9 * delta);
        sim.setDormant(site.id, site.progress < 1);
      });
      s.ai.update(dt, () => aiWorld(team)).forEach((command) => runAi(team, command));
    });
    captures = captures.map((capture, i) => stepCapture(capture, presence(points[i], matchRules.captureRadius), dt, alliances).state);
    const step = stepObjective(objective, presence(objectiveCenter, matchRules.objectiveRadius), dt, alliances);
    objective = step.state;
    if (objectiveWins && step.event === 'won' && objective.holder) {
      winner = objective.holder as 'player' | 'enemy';
      reason = 'objective';
    }
  }
  return {
    winner,
    reason,
    duration: time,
    casts: { player: side('player').casts, enemy: side('enemy').casts },
    upgrades: { player: aiWorld('player').upgradesOwned, enemy: aiWorld('enemy').upgradesOwned },
    levels: { player: side('player').level, enemy: side('enemy').level },
  };
}
