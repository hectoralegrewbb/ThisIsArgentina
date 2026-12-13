import type { Team } from '../../src/core/gameState';
import { computeLevel } from '../../src/core/progression';
import { createRng } from '../../src/core/rng';
import { Alliances, modes, type MatchMode } from '../../src/core/teams';
import { factions, type FactionDef } from '../../src/factions';
import { getMatchMap } from '../../src/maps';
import { buildLayout } from '../../src/maps/layout';
import type { GridPoint } from '../../src/maps/types';
import { stepCapture, stepObjective, type CaptureState, type ObjectiveState, type Presence } from '../../src/match/capture';
import { EnemyAi, type AiCommand, type AiRelation, type AiWorld } from '../../src/match/enemyAi';
import { ProductionQueue } from '../../src/match/productionQueue';
import { difficulties, incomePerSecond, levelUpgrades, matchRules, type Difficulty } from '../../src/match/rules';
import { basePopulationCap } from '../../src/match/shop';
import { BattleSim, distance, type CombatRole } from '../../src/units/battleSim';
import { commandCenterDef } from '../../src/units/buildingInfo';
import { kindsOfRole, troopDef, type TroopKind } from '../../src/units/troops';

/**
 * Partida libre sin Phaser para medir el ritmo: mismas reglas de economía, puntos, Rosada,
 * producción e IA que `MatchDirector`, sin edificios, tienda, habilidades, líderes ni
 * recolectables. El asiento del jugador lo maneja la IA en Normal (un jugador promedio).
 */
export interface SkirmishPace {
  mode: MatchMode;
  difficulty: Difficulty;
  seed: number;
  outcome: 'won' | 'lost' | 'timeout';
  duration: number;
  /** Primer choque con la tropa o la base del jugador. */
  firstContact: number | null;
  /** Primera vez que un rival viene a la mitad del mapa del jugador. */
  firstPressure: number | null;
  /** Tramo más largo sin pelea ni cambio de bandera del jugador. */
  longestCalm: number;
}

interface Side {
  faction: FactionDef;
  ai: EnemyAi;
  queue: ProductionQueue;
  baseId: string;
  wallet: number;
  earned: number;
  level: number;
}

const dt = 0.05;
const incomeEvery = 1;

export function playSkirmish(mode: MatchMode, difficulty: Difficulty, seed: number, mapId = 'plazaDeMayo', maxSeconds = 900): SkirmishPace {
  const rng = createRng(seed);
  const alliances = new Alliances(modes[mode]);
  const map = getMatchMap(mapId, mode);
  const layout = buildLayout(map, true, alliances.seats);
  const sim = new BattleSim(layout.nav, layout.rally, alliances);
  const pool = Object.values(factions);
  const sides = new Map<Team, Side>();
  alliances.seats.forEach((team, i) => {
    const faction = pool[(i + seed) % pool.length];
    const f = layout.bases[team];
    const baseId = `${team}-base`;
    sim.addStructure({ id: baseId, team, def: commandCenterDef(faction), center: { col: f.col + f.w / 2, row: f.row + f.d / 2 }, radius: (Math.max(f.w, f.d) / 2) * 1.05 });
    // El asiento del jugador piensa como un jugador promedio (Normal); los aliados igual.
    const profile = alliances.hostile('player', team) ? difficulties[difficulty] : difficulties.normal;
    sides.set(team, { faction, ai: new EnemyAi(profile, faction.aiMix), queue: new ProductionQueue(), baseId, wallet: matchRules.startingInfluence, earned: 0, level: 0 });
  });
  const points = map.strategicPoints.map((point) => ({ center: { col: point.col + 0.5, row: point.row + 0.5 } }));
  let captures: CaptureState[] = points.map(() => ({ owner: null, progress: 0 }));
  let objective: ObjectiveState = { holder: null, held: 0 };
  const casa = layout.casaRosada;
  const objectiveCenter = { col: casa.col + casa.w / 2, row: casa.row + casa.d / 2 };
  const eliminated = new Set<Team>();
  const combat = new Set<number>();
  const beats: number[] = [0];
  let firstPressure: number | null = null;
  let time = 0;
  let sinceIncome = 0;
  let counter = 0;
  let outcome: SkirmishPace['outcome'] | null = null;
  const sideOf = (team: Team): Side => sides.get(team)!;
  const relation = (viewer: Team, owner: Team | null | undefined): AiRelation | null =>
    !owner ? null : owner === viewer ? 'self' : alliances.friendly(viewer, owner) ? 'ally' : 'foe';
  const presence = (center: GridPoint, radius: number): Presence => {
    const out: Presence = {};
    for (const unit of sim.all()) if (!unit.isStatic && unit.hp > 0 && !eliminated.has(unit.team) && distance(unit.pos, center) <= radius) out[unit.team] = (out[unit.team] ?? 0) + 1;
    return out;
  };
  const owned = (team: Team): number => captures.filter((capture) => capture.owner === team).length;
  const grant = (team: Team, amount: number): void => {
    const side = sideOf(team);
    side.wallet += amount;
    side.earned += amount;
    const level = Math.max(side.level, computeLevel(side.earned, owned(team)));
    for (let reached = side.level + 1; reached <= level; reached += 1) {
      const upgrade = levelUpgrades[reached];
      if (upgrade) kindsOfRole(upgrade.role).forEach((kind) => sim.upgrade(team, troopDef(side.faction, kind).id, upgrade.hp, upgrade.dmg));
    }
    side.level = level;
  };
  const foeHome = (team: Team): GridPoint => {
    const foes = alliances.foesOf(team).filter((foe) => !eliminated.has(foe));
    const target = foes.sort((a, b) => distance(layout.rally[a], layout.rally[team]) - distance(layout.rally[b], layout.rally[team]))[0] ?? team;
    return layout.rally[target];
  };
  const aiWorld = (team: Team): AiWorld => {
    const side = sideOf(team);
    const own = sim.all().filter((unit) => unit.team === team && !unit.isStatic && unit.hp > 0);
    const role = (r: CombatRole): number => side.faction.units[r].cost;
    return {
      time,
      influence: side.wallet,
      population: own.length,
      populationCap: basePopulationCap,
      queueLength: side.queue.length,
      level: side.level,
      costs: { melee: role('melee'), ranged: role('ranged'), tank: role('tank') },
      altCosts: { melee: side.faction.extras.melee.cost, ranged: side.faction.extras.ranged.cost, tank: side.faction.extras.tank.cost },
      structureCost: 9999,
      canBuild: false,
      structures: 0,
      units: own.map((unit) => ({ id: unit.id, role: unit.role as CombatRole, pos: unit.pos, idle: sim.isIdle(unit.id) })),
      foes: sim.all().filter((unit) => !unit.isStatic && unit.hp > 0 && alliances.hostile(team, unit.team) && !eliminated.has(unit.team)).map((unit) => unit.pos),
      points: points.map((point, i) => ({ pos: point.center, owner: relation(team, captures[i].owner) })),
      home: layout.rally[team],
      foeHome: foeHome(team),
      allyHomes: alliances.alliesOf(team).filter((ally) => !eliminated.has(ally)).map((ally) => layout.rally[ally]),
      objective: objectiveCenter,
      objectiveHolder: relation(team, objective.holder),
      abilities: [],
      upgradesOwned: 0,
      upgrades: [],
      engaged: own.filter((unit) => unit.targetId && !sim.get(unit.targetId)?.isStatic).length,
    };
  };
  const runAi = (team: Team, command: AiCommand): void => {
    const side = sideOf(team);
    if (command.type === 'produce') {
      const kind = (command.alt ? `${command.role}Alt` : command.role) as TroopKind;
      const def = troopDef(side.faction, kind);
      if (side.wallet < def.cost) return;
      side.wallet -= def.cost;
      side.queue.enqueue(kind, def.buildTime);
    } else if (command.type === 'order') sim.issue(command.ids, 'attack', command.point, null);
  };
  const spawn = (team: Team, kind: TroopKind): void => {
    const exit = layout.rally[team];
    const base = layout.bases[team];
    const away = { col: Math.sign(exit.col - (base.col + base.w / 2)), row: Math.sign(exit.row - (base.row + base.d / 2)) };
    counter += 1;
    const id = `${team}-${counter}`;
    sim.addUnit({ id, team, def: troopDef(sideOf(team).faction, kind), pos: { col: exit.col - away.col * 0.75, row: exit.row - away.row * 0.75 } });
    sim.issue([id], 'guard', { col: exit.col + (rng() - 0.5) * 3, row: exit.row + (rng() - 0.5) * 3 }, null);
  };
  const playerHalf = (pos: GridPoint): boolean => distance(pos, layout.rally.player) < distance(pos, objectiveCenter);
  const eliminate = (team: Team): void => {
    eliminated.add(team);
    sim.all().filter((unit) => unit.team === team).forEach((unit) => sim.removeUnit(unit.id));
  };

  while (!outcome && time < maxSeconds) {
    time += dt;
    const second = Math.floor(time);
    for (const event of sim.step(dt)) {
      if (event.type === 'attack') {
        const a = sim.get(event.attackerId);
        const b = sim.get(event.targetId);
        if (a?.team === 'player' || b?.team === 'player') combat.add(second);
      } else if (event.type === 'death') {
        if (event.unitId.endsWith('-base')) {
          if (event.team === 'player') outcome = 'lost';
          else {
            eliminate(event.team);
            if (!alliances.foesOf('player').some((foe) => !eliminated.has(foe))) outcome = 'won';
          }
        } else if (event.killer && sides.has(event.killer) && !eliminated.has(event.killer)) grant(event.killer, matchRules.killBounty);
      }
    }
    if (firstPressure === null && sim.all().some((unit) => !unit.isStatic && unit.hp > 0 && alliances.hostile('player', unit.team) && playerHalf(unit.pos))) firstPressure = time;
    sinceIncome += dt;
    if (sinceIncome >= incomeEvery) {
      sinceIncome -= incomeEvery;
      sides.forEach((_side, team) => {
        if (eliminated.has(team)) return;
        grant(team, incomePerSecond(owned(team), 0) * (alliances.hostile('player', team) ? difficulties[difficulty].incomeScale : 1));
      });
    }
    sides.forEach((side, team) => {
      if (eliminated.has(team)) return;
      side.queue.step(dt).forEach((kind) => spawn(team, kind));
      side.ai.update(dt, () => aiWorld(team)).forEach((command) => runAi(team, command));
    });
    captures = captures.map((capture, i) => {
      const { state, event } = stepCapture(capture, presence(points[i].center, matchRules.captureRadius), dt, alliances);
      if (event && (state.owner === 'player' || capture.owner === 'player')) beats.push(time);
      return state;
    });
    const step = stepObjective(objective, presence(objectiveCenter, matchRules.objectiveRadius), dt, alliances);
    objective = step.state;
    if (step.event === 'won' && objective.holder) outcome = alliances.friendly('player', objective.holder) ? 'won' : 'lost';
  }
  const marks = [...new Set([...combat, ...beats.map(Math.floor)])].sort((a, b) => a - b);
  marks.push(Math.floor(time));
  let longestCalm = 0;
  marks.reduce((previous, mark) => ((longestCalm = Math.max(longestCalm, mark - previous)), mark), 0);
  const fights = [...combat];
  return { mode, difficulty, seed, outcome: outcome ?? 'timeout', duration: time, firstContact: fights.length ? Math.min(...fights) : null, firstPressure, longestCalm };
}
