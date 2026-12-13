import { setBlocked, hasLineOfSight, type NavGrid } from '../../src/core/pathfinding';
import type { GridPoint } from '../../src/maps/types';
import { inSight, lookAngle } from '../../src/story/alarmMeter';
import { CrowdMeter, crowdSlow, tiredBelow, tiredSlow, tireAmount } from '../../src/story/crowdMeter';
import { CureField } from '../../src/story/cureField';
import { RubbleField, rubbleRules } from '../../src/story/rubbleField';
import type { MissionHazard } from '../../src/story/missionScript';
import type { BattleSim, SimUnit } from '../../src/units/battleSim';
import type { BuffStat } from '../../src/units/traits';

/**
 * Las reglas de los peligros de misión sin dibujos (gas, colectivo, olla, barro, tractor,
 * hidrante, remarcadora, curas, escombros, guardias y amontonamientos), con los mismos números que
 * `src/match/mission*.ts`. Solo sirve para las pruebas de ritmo: la escena real usa las suyas.
 */
const pulseEvery = 0.4;
const pulseLife = 0.6;
const gasSlow = 0.55;
const coverTaken = 0.6;
const coverReach = 1.7;
const cacerolaReach = 3.2;
const hydrantEvery = 3.4;
const hydrantReach = 3.6;
const hydrantPush = 2.2;
const mudSlow = 0.5;
const tractorReach = 2.2;
const tractorTaken = 0.75;
const tiaReach = 3;
const tiaHeal = 0.035;
const passReach = 1.2;
const zaps = {
  labeler: { every: 5, reach: 4.5, targets: 3, life: 5, stat: 'speed' as BuffStat, mult: 0.7 },
  retainer: { every: 5.5, reach: 4.5, targets: 3, life: 6, stat: 'dmg' as BuffStat, mult: 0.65 },
};

type Gear = 'hydrant' | 'labeler' | 'retainer' | 'tractor' | 'heal' | 'cheer' | 'watch';

interface Spot {
  center: GridPoint;
  radius: number;
  tag?: string;
}

interface Gas extends Spot {
  on: number;
  off: number;
  clock: number;
}

interface Crowd extends Spot {
  meter: CrowdMeter;
}

export interface HazardHooks {
  resolve(at: MissionHazard['at']): GridPoint;
  /** Caídas propias que esperan el hospital, y cómo devolver una. */
  fallen(): number;
  revive(at: GridPoint): void;
  disguise(seconds: number): void;
}

const near = (unit: SimUnit, at: GridPoint, radius: number): boolean => Math.hypot(unit.pos.col - at.col, unit.pos.row - at.row) <= radius;
const cellCenter = (p: GridPoint): GridPoint => ({ col: Math.floor(p.col) + 0.5, row: Math.floor(p.row) + 0.5 });

export class HeadlessHazards {
  private readonly gases: Gas[] = [];
  private readonly covers: Spot[] = [];
  private readonly pots: Array<Spot & { perSecond: number }> = [];
  private readonly muds: Spot[] = [];
  private readonly passes: Array<Spot & { seconds: number }> = [];
  private readonly crowds: Crowd[] = [];
  private readonly cures = new CureField();
  private readonly rubble = new RubbleField();
  private readonly gear = new Map<string, { kind: Gear; clock: number }>();
  private sincePulse = 0;
  private time = 0;
  cheered = 0;

  constructor(
    private readonly sim: BattleSim,
    private readonly nav: NavGrid,
    private readonly hooks: HazardHooks,
  ) {}

  add(hazard: MissionHazard, live: boolean): void {
    const at = this.hooks.resolve(hazard.at);
    const tag = hazard.tag;
    if (hazard.kind === 'gas') this.gases.push({ center: at, radius: hazard.radius, on: hazard.on ?? Infinity, off: hazard.off ?? 0, clock: 0, tag });
    else if (hazard.kind === 'mud') this.muds.push({ center: at, radius: hazard.radius, tag });
    else if (hazard.kind === 'cover' || hazard.kind === 'heal') {
      const center = cellCenter(at);
      setBlocked(this.nav, Math.floor(at.col), Math.floor(at.row), true);
      if (hazard.kind === 'cover') this.covers.push({ center, radius: coverReach, tag });
      else this.pots.push({ center, radius: hazard.radius, perSecond: hazard.perSecond, tag });
    } else if (hazard.kind === 'cure') {
      const center = cellCenter(at);
      if (hazard.cure === 'hospital' || hazard.cure === 'kiosk') setBlocked(this.nav, Math.floor(at.col), Math.floor(at.row), true);
      this.cures.add(hazard.cure, center, tag);
    } else if (hazard.kind === 'rubble') this.rubble.add(at, hazard.radius, tag, live);
    else if (hazard.kind === 'pass') this.passes.push({ center: at, radius: passReach, seconds: hazard.seconds, tag });
    else if (hazard.kind === 'crowd') this.crowds.push({ center: at, radius: hazard.radius, meter: new CrowdMeter(hazard.seconds), tag });
  }

  clear(tags: string[]): void {
    const gone = (spot: { tag?: string }): boolean => Boolean(spot.tag && tags.includes(spot.tag));
    const drop = <T extends { tag?: string }>(list: T[], free = false): void => {
      for (const spot of list.filter(gone)) {
        if (free && 'center' in spot) {
          const c = (spot as unknown as Spot).center;
          setBlocked(this.nav, Math.floor(c.col), Math.floor(c.row), false);
        }
        list.splice(list.indexOf(spot), 1);
      }
    };
    drop(this.gases);
    drop(this.covers, true);
    drop(this.pots, true);
    drop(this.muds);
    drop(this.passes);
    this.cures.clear(tags);
    this.rubble.clear(tags);
  }

  addGear(id: string, kind: Gear): void {
    const every = kind === 'hydrant' ? hydrantEvery * 0.6 : kind === 'labeler' || kind === 'retainer' ? zaps[kind].every * 0.5 : 0;
    this.gear.set(id, { kind, clock: every });
  }

  /** Amontonamientos que todavía no abrieron paso, con su centro (para el bot). */
  closedCrowds(): GridPoint[] {
    return this.crowds.filter((crowd) => !crowd.meter.open).map((crowd) => crowd.center);
  }

  /** Lugares de cura todavía en el mapa (para el bot). */
  cureSpots(): GridPoint[] {
    return this.cures.list().map((spot) => spot.center);
  }

  /** Avanza y devuelve cuántos de la tropa propia ve algún guardia. */
  update(dt: number, disguised: boolean): number {
    this.time += dt;
    this.gases.forEach((gas) => (gas.clock += dt));
    this.rubble.step(dt);
    const units = this.sim.all().filter((unit) => unit.hp > 0 && !unit.isStatic);
    const mine = units.filter((unit) => unit.team === 'player');
    this.stepCrowds(dt, mine);
    this.stepCures(dt, mine);
    this.stepGear(dt, units);
    this.pickPasses(mine);
    this.sincePulse += dt;
    if (this.sincePulse >= pulseEvery) {
      this.sincePulse = 0;
      this.pulse(units, mine);
    }
    return disguised ? 0 : this.spotted(units, mine);
  }

  private gasActive(gas: Gas): boolean {
    const period = gas.on + gas.off;
    const phase = Number.isFinite(period) && gas.off > 0 ? gas.clock % period : 0;
    return phase < gas.on;
  }

  private buff(units: SimUnit[], stat: BuffStat, mult: number, source: string): void {
    if (units.length) this.sim.buff(units.map((unit) => unit.id), stat, mult, pulseLife, `mision:${source}`);
  }

  private pulse(units: SimUnit[], mine: SimUnit[]): void {
    const isGear = (unit: SimUnit, kind: Gear): boolean => this.gear.get(unit.id)?.kind === kind;
    const fighters = mine.filter((unit) => !isGear(unit, 'heal') && !isGear(unit, 'cheer'));
    this.buff(mine.filter((unit) => this.gases.some((gas) => this.gasActive(gas) && near(unit, gas.center, gas.radius))), 'speed', gasSlow, 'gas');
    this.buff(fighters.filter((unit) => this.covers.some((cover) => near(unit, cover.center, cover.radius))), 'taken', coverTaken, 'cover');
    const tractors = units.filter((unit) => isGear(unit, 'tractor'));
    this.buff(units.filter((unit) => !isGear(unit, 'tractor') && this.muds.some((mud) => near(unit, mud.center, mud.radius))), 'speed', mudSlow, 'barro');
    this.buff(units.filter((unit) => !isGear(unit, 'tractor') && tractors.some((t) => t.team === unit.team && near(unit, t.pos, tractorReach))), 'taken', tractorTaken, 'tractor');
    const rubbled = units.filter((unit) => this.rubble.covers(unit.pos));
    this.buff(rubbled, 'speed', rubbleRules.slow, 'escombro');
    this.buff(rubbled, 'taken', rubbleRules.taken, 'escombroCubre');
    const healers = mine.filter((unit) => isGear(unit, 'heal'));
    fighters.forEach((unit) => {
      if (unit.hp >= unit.maxHp) return;
      const pot = this.pots.find((item) => near(unit, item.center, item.radius));
      const rate = (pot?.perSecond ?? 0) + (healers.some((tia) => near(unit, tia.pos, tiaReach)) ? tiaHeal : 0);
      if (rate > 0) this.sim.restore(unit.id, unit.maxHp * rate * pulseEvery);
    });
    const cheerers = mine.filter((unit) => isGear(unit, 'cheer'));
    const cheered = fighters.filter((unit) => cheerers.some((cheer) => near(unit, cheer.pos, cacerolaReach)));
    this.buff(cheered, 'speed', 1.2, 'cacerola');
    this.buff(cheered, 'dmg', 1.15, 'cacerolaMoral');
    const open = this.crowds.filter((crowd) => !crowd.meter.open);
    this.buff(mine.filter((unit) => open.some((crowd) => near(unit, crowd.center, crowd.radius))), 'speed', crowdSlow, 'gente');
    if (this.crowds.length) this.buff(mine.filter((unit) => unit.hp < unit.maxHp * tiredBelow), 'speed', tiredSlow, 'cansancio');
  }

  private stepCrowds(dt: number, mine: SimUnit[]): void {
    this.crowds
      .filter((crowd) => !crowd.meter.open)
      .forEach((crowd) => {
        const inside = mine.filter((unit) => near(unit, crowd.center, crowd.radius));
        if (crowd.meter.step(dt, inside.length)) this.cheered += 1;
        inside.forEach((unit) => {
          const amount = tireAmount(unit.hp, unit.maxHp, dt);
          if (amount > 0) this.sim.restore(unit.id, -amount);
        });
      });
  }

  private stepCures(dt: number, mine: SimUnit[]): void {
    const events = this.cures.step(dt, mine.map((unit) => ({ id: unit.id, pos: unit.pos, hp: unit.hp, maxHp: unit.maxHp })), this.hooks.fallen());
    for (const event of events) {
      if (event.type === 'heal') this.sim.restore(event.unitId, event.amount);
      else if (event.type === 'revive') {
        const spot = this.cures.list().find((item) => item.id === event.spotId);
        if (spot) this.hooks.revive({ col: spot.center.col + 1, row: spot.center.row + 1 });
      }
    }
  }

  private stepGear(dt: number, units: SimUnit[]): void {
    for (const [id, gear] of this.gear) {
      if (gear.kind !== 'hydrant' && gear.kind !== 'labeler' && gear.kind !== 'retainer') continue;
      const boss = this.sim.get(id);
      if (!boss || boss.hp <= 0) {
        this.gear.delete(id);
        continue;
      }
      gear.clock -= dt;
      if (gear.clock > 0) continue;
      if (gear.kind === 'hydrant') {
        gear.clock = hydrantEvery;
        const targets = units.filter((unit) => unit.team !== boss.team && near(unit, boss.pos, hydrantReach));
        targets.forEach((unit) => {
          const dc = unit.pos.col - boss.pos.col;
          const dr = unit.pos.row - boss.pos.row;
          const length = Math.hypot(dc, dr) || 1;
          const force = hydrantPush * (1 - (length / hydrantReach) * 0.4);
          this.sim.shove(unit.id, (dc / length) * force, (dr / length) * force);
        });
        if (targets.length) this.sim.buff(targets.map((unit) => unit.id), 'speed', 0.7, 1.4, 'mision:mojado');
        continue;
      }
      const profile = zaps[gear.kind];
      gear.clock = profile.every;
      const dist = (unit: SimUnit): number => Math.hypot(unit.pos.col - boss.pos.col, unit.pos.row - boss.pos.row);
      const targets = units
        .filter((unit) => unit.team !== boss.team && near(unit, boss.pos, profile.reach))
        .sort((a, b) => dist(a) - dist(b))
        .slice(0, profile.targets);
      // La remarcadora alterna velocidad y daño al azar; acá, alternado fijo para que sea repetible.
      targets.forEach((unit, i) => {
        const stat = gear.kind === 'labeler' && i % 2 === 1 ? 'dmg' : profile.stat;
        this.sim.buff([unit.id], stat, profile.mult, profile.life, `mision:${gear.kind}`);
      });
    }
  }

  private pickPasses(mine: SimUnit[]): void {
    for (const pass of [...this.passes]) {
      if (!mine.some((unit) => near(unit, pass.center, pass.radius))) continue;
      this.passes.splice(this.passes.indexOf(pass), 1);
      this.hooks.disguise(pass.seconds);
    }
  }

  private spotted(units: SimUnit[], mine: SimUnit[]): number {
    const seen = new Set<string>();
    let phase = 0;
    for (const [id, gear] of this.gear) {
      if (gear.kind !== 'watch') continue;
      phase += 1.7;
      const guard = units.find((unit) => unit.id === id);
      if (!guard) continue;
      const angle = lookAngle(guard.heading, guard.activity !== 'idle', this.time, phase - 1.7);
      mine.filter((unit) => inSight(guard.pos, angle, unit.pos) && hasLineOfSight(this.nav, guard.pos, unit.pos)).forEach((unit) => seen.add(unit.id));
    }
    return seen.size;
  }

  /** Lugar de un guardia que vio a alguien: al sonar la alarma salen todos hacia ahí. */
  guards(): string[] {
    return [...this.gear].filter(([, gear]) => gear.kind === 'watch').map(([id]) => id);
  }
}
