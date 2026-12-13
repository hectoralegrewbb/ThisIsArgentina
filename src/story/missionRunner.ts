import { AlarmMeter, type AlarmSnapshot } from './alarmMeter';
import { CutLedger, OfficeClaims, type CutKind, type CutSnapshot } from './cutLedger';
import { PriceMeter, type PriceSnapshot } from './priceMeter';
import {
  defaultHoldRadius,
  defaultReachRadius,
  type MissionAnchor,
  type MissionScript,
  type MissionStep,
} from './missionScript';

/** Lo que el runner necesita saber del mundo; la escena lo arma con la simulación. */
export interface MissionWorld {
  /** Tropas propias vivas (sin edificios ni temporales). */
  playerAlive: number;
  /** Cuántas tropas de cada bando hay a `radius` casillas de un lugar. */
  presence(at: MissionAnchor, radius: number): { player: number; enemy: number };
  /** Unidades o estructuras vivas con esa etiqueta. */
  tagAlive(tag: string): number;
  /** Cuántas con esa etiqueta entraron en escena en total. */
  tagSpawned(tag: string): number;
  /**
   * Cuántas con esa etiqueta llegaron a `radius` del lugar. Las que llegan quedan contadas
   * (la escena las saca del mapa con un festejo), así no se pueden perder después.
   */
  tagArrived(tag: string, at: MissionAnchor, radius: number): number;
  /** Grupos de reclutas que ya se sumaron (con esa etiqueta, o todos). */
  joined(tag?: string): number;
  /** Cuántos de la tropa propia están en el cono de algún guardia (infiltración). */
  spotted?: number;
  /** Amontonamientos que ya abrieron paso en la misión (festejo). */
  cheered?: number;
  /** Tropas rivales vivas (sin edificios ni temporales). */
  enemyAlive?: number;
  /** Amontonamientos que todavía no abrieron paso. */
  crowdsClosed?: number;
  /** Rivales que vienen en camino (con orden de avanzar o moverse), estén donde estén. */
  enemyIncoming?: number;
}

export type LossReason = 'wiped' | 'escort' | 'time' | 'prices' | 'alarm';

export type MissionOutput =
  | { type: 'stepStarted'; index: number }
  | { type: 'stepDone'; index: number }
  | { type: 'wave'; index: number; wave: number }
  /** Bajan refuerzos propios (el `reinforce` del paso). */
  | { type: 'reinforce'; index: number }
  /** Sostener o aguantar sin rivales cerca ni oleadas por venir: el reloj corre más rápido. */
  | { type: 'clear'; index: number }
  /** Pasó por uno de los lugares de un paso "juntá" (`place` es su índice). */
  | { type: 'collected'; index: number; place: number }
  /** El cartel remarcó: `level` subas en total. */
  | { type: 'priceUp'; level: number; value: number }
  /** Sonó la alarma (`trips` veces en total). */
  | { type: 'alarm'; trips: number }
  /** Te cortaron algo (recortes). */
  | { type: 'cut'; kind: CutKind }
  /** Recuperaste un ministerio: vuelve `kind` (null si no había nada cortado). */
  | { type: 'restore'; kind: CutKind | null; office: number }
  | { type: 'won' }
  | { type: 'lost'; reason: LossReason };

/** Foto para el HUD: paso actual, qué falta y cuánto avanzó. */
export interface MissionSnapshot {
  index: number;
  total: number;
  title: string;
  hint: string;
  /** 0..1 del paso actual. */
  progress: number;
  /** Segundos que quedan si hay tiempo límite (null si no hay). */
  timeLeft: number | null;
  /** Lo que se cuenta en el centro de la barra de partida ("12 s", "3"). */
  counter: string | null;
  /** Cartel de precios, si la misión lo tiene. */
  price: PriceSnapshot | null;
  /** Lugares del paso "juntá" que ya se tocaron (índices). */
  collected: number[];
  /** Alarma de infiltración, si la misión la tiene. */
  alarm: AlarmSnapshot | null;
  /** Recortes y avance de cada ministerio (1 = recuperado), si la misión los tiene. */
  cuts: (CutSnapshot & { offices: number[] }) | null;
}

/** Tiempo sin nadie adentro antes de que una toma empiece a enfriarse. */
const holdDecay = 0.5;
/** No se pierde por "sin tropas" en el primer instante (las tropas recién aparecen). */
const wipeGrace = 0.5;
/** Segundos para recuperar un ministerio, si el guion no dice otra cosa. */
const defaultOfficeSeconds = 4;
/**
 * Cuando ya salieron todas las oleadas del paso y no hay rivales cerca, esperar no tiene
 * gracia: el reloj de sostener/aguantar corre a este ritmo para que no sea difícil "por esperar".
 */
export const clearPace = 3;
/** Radio alrededor del lugar en el que un rival todavía cuenta como amenaza. */
export const clearRadius = 8;
/** Segundos de calma seguida antes de apurar el reloj (no se apura entre dos golpes). */
export const clearGrace = 2;

/**
 * Avanza un guion de misión paso a paso. Es puro: no conoce Phaser ni la simulación,
 * así se testea con un mundo de mentira. Cada llamada devuelve lo que pasó.
 */
/** Avance de `done` sobre `target`; sin nada que hacer, el paso está cumplido. */
function fraction(done: number, target: number): number {
  return target <= 0 ? 1 : Math.min(1, done / target);
}

export class MissionRunner {
  private index = -1;
  private stepTime = 0;
  private held = 0;
  private kills = 0;
  private wavesSettled = false;
  private elapsed = 0;
  private done = false;
  private wavesFired = 0;
  /** Segundos de aguante que cuentan para "survive" (pueden correr a ritmo `clearPace`). */
  private survived = 0;
  /** Ya se avisó en este paso que el reloj corre más rápido. */
  private clearAnnounced = false;
  /** Segundos seguidos sin amenaza en este paso. */
  private calmFor = 0;
  private reinforced = 0;
  /** Segundo del paso en que bajó el último refuerzo. */
  private lastReinforceAt = 0;
  private visited = new Set<number>();
  /** Amontonamientos ya abiertos cuando empezó el paso (abrir paso cuenta desde ahí). */
  private cheerBase: number | null = null;
  private readonly prices: PriceMeter | null;
  private readonly alarm: AlarmMeter | null;
  private readonly cuts: CutLedger | null;
  private readonly offices: OfficeClaims | null;

  constructor(private readonly script: MissionScript) {
    this.prices = script.prices ? new PriceMeter(script.prices) : null;
    this.alarm = script.alarm ? new AlarmMeter(script.alarm) : null;
    this.cuts = script.cuts ? new CutLedger(script.cuts) : null;
    this.offices = script.cuts ? new OfficeClaims(script.cuts.offices?.length ?? 0, script.cuts.officeSeconds ?? defaultOfficeSeconds) : null;
  }

  /** Recorte en el acto (eventos del guion): devuelve el cambio para la escena. */
  cutNow(kind: CutKind): MissionOutput[] {
    if (!this.cuts || this.done) return [];
    const change = this.cuts.cut(kind);
    return [{ type: 'cut', kind: change.type === 'cut' ? change.kind : kind }];
  }

  /** Peso de los recortes sobre la tropa propia (la escena lo aplica a la simulación). */
  get cutBonus(): { dmg: number; taken: number; speed: number } {
    return this.cuts?.bonus() ?? { dmg: 1, taken: 1, speed: 1 };
  }

  /** Credencial de amigo: los guardias no ven a nadie esos segundos. */
  disguise(seconds: number): void {
    this.alarm?.disguise(seconds);
  }

  /** Para la escena: con credencial los conos se ven apagados. */
  get disguised(): boolean {
    return this.alarm?.disguised ?? false;
  }

  /** Congela los precios (eventos del guion); Infinity los para. */
  freezePrices(seconds: number): void {
    this.prices?.freeze(seconds);
  }

  get current(): MissionStep | undefined {
    return this.script.steps[this.index];
  }

  get stepIndex(): number {
    return this.index;
  }

  /**
   * ¿Algún paso que viene después vuelve a escoltar a los de esta etiqueta? Entonces los que
   * llegan se quedan en el mapa (siguen camino) en vez de salir festejando.
   */
  escortContinues(tag: string): boolean {
    return this.script.steps.slice(this.index + 1).some((step) => step.objective.kind === 'escort' && step.objective.tag === tag);
  }

  get finished(): boolean {
    return this.done;
  }

  /** Arranca el primer paso. */
  start(): MissionOutput[] {
    if (this.index >= 0) return [];
    return this.enter(0);
  }

  /** Una baja rival (para los pasos "derrotá N"). */
  addKill(): void {
    this.kills += 1;
  }

  step(dt: number, world: MissionWorld): MissionOutput[] {
    if (this.done || this.index < 0) return [];
    this.elapsed += dt;
    this.stepTime += dt;
    const step = this.current;
    if (!step) return [];
    const lost = this.lossOf(step, world);
    if (lost) {
      this.done = true;
      return [{ type: 'lost', reason: lost }];
    }
    // Las oleadas que salen en este cuadro todavía no pusieron a su gente en el mapa.
    this.wavesSettled = !this.wavesPending(step);
    const waves = [...this.dueWaves(step), ...this.dueReinforce(step, world), ...this.trackCollect(step, world)];
    const priced = this.stepPrices(dt, world);
    if (priced === 'over') {
      this.done = true;
      return [...waves, { type: 'lost', reason: 'prices' }];
    }
    waves.push(...priced);
    const alarmed = this.stepAlarm(dt, world);
    if (alarmed === 'over') {
      this.done = true;
      return [...waves, { type: 'lost', reason: 'alarm' }];
    }
    waves.push(...alarmed, ...this.stepCuts(dt, world));
    const quiet = this.isQuiet(step, world);
    const pace = quiet && this.calmFor >= clearGrace ? clearPace : 1;
    this.calmFor = quiet ? this.calmFor + dt : 0;
    if (pace > 1 && !this.clearAnnounced) {
      this.clearAnnounced = true;
      waves.push({ type: 'clear', index: this.index });
    }
    this.survived += dt * pace;
    this.trackHold(step, world, dt * pace);
    if (this.cheerBase === null) this.cheerBase = world.cheered ?? 0;
    if (this.ratio(step, world) < 1) return waves;
    const out: MissionOutput[] = [...waves, { type: 'stepDone', index: this.index }];
    if (this.index + 1 >= this.script.steps.length) {
      this.done = true;
      out.push({ type: 'won' });
      return out;
    }
    return [...out, ...this.enter(this.index + 1)];
  }

  snapshot(world: MissionWorld): MissionSnapshot | null {
    const step = this.current;
    if (!step) return null;
    const left = this.left(step, world);
    const counter = left === null ? null : ['hold', 'holdAll', 'survive'].includes(step.objective.kind) ? `${left} s` : String(left);
    return {
      index: this.index,
      total: this.script.steps.length,
      title: step.title,
      hint: step.hint.replace('{n}', String(left ?? '')),
      progress: this.ratio(step, world),
      timeLeft: this.script.timeLimit === undefined ? null : Math.max(0, Math.ceil(this.script.timeLimit - this.elapsed)),
      counter,
      price: this.prices?.snapshot() ?? null,
      collected: [...this.visited],
      alarm: this.alarm?.snapshot() ?? null,
      cuts: this.cuts && this.offices ? { ...this.cuts.snapshot(), offices: this.offices.progress() } : null,
    };
  }

  private enter(index: number): MissionOutput[] {
    this.index = index;
    this.stepTime = 0;
    this.held = 0;
    this.kills = 0;
    this.wavesFired = 0;
    this.survived = 0;
    this.clearAnnounced = false;
    this.calmFor = 0;
    this.reinforced = 0;
    this.lastReinforceAt = 0;
    this.wavesSettled = false;
    this.visited = new Set();
    this.cheerBase = null;
    return [{ type: 'stepStarted', index }];
  }

  /** Oleadas del paso que ya tocan (en orden de `after`). */
  private dueWaves(step: MissionStep): MissionOutput[] {
    const waves = step.waves ?? [];
    const out: MissionOutput[] = [];
    while (this.wavesFired < waves.length && waves[this.wavesFired].after <= this.stepTime) {
      out.push({ type: 'wave', index: this.index, wave: this.wavesFired });
      this.wavesFired += 1;
    }
    return out;
  }

  /**
   * Refuerzos propios del paso: uno cada `every` segundos, hasta `max`. En "sostené todos" con
   * menos tropa que lugares el paso no se puede cumplir: siguen bajando (cada medio `every`) para
   * que el jugador no quede trabado esperando una derrota que no llega.
   */
  private dueReinforce(step: MissionStep, world: MissionWorld): MissionOutput[] {
    const rule = step.reinforce;
    if (!rule) return [];
    const out: MissionOutput[] = [];
    while (this.reinforced < rule.max && (this.reinforced + 1) * rule.every <= this.stepTime) {
      this.reinforced += 1;
      this.lastReinforceAt = this.reinforced * rule.every;
      out.push({ type: 'reinforce', index: this.index });
    }
    const short = step.objective.kind === 'holdAll' && world.playerAlive < step.objective.at.length;
    if (short && this.stepTime - this.lastReinforceAt >= rule.every / 2) {
      this.lastReinforceAt = this.stepTime;
      out.push({ type: 'reinforce', index: this.index });
    }
    return out;
  }

  /** Juntá: cada lugar nuevo que toca la tropa propia queda marcado y congela los precios. */
  private trackCollect(step: MissionStep, world: MissionWorld): MissionOutput[] {
    const objective = step.objective;
    if (objective.kind !== 'collect') return [];
    const out: MissionOutput[] = [];
    objective.at.forEach((at, place) => {
      if (this.visited.has(place) || world.presence(at, objective.radius ?? defaultReachRadius).player === 0) return;
      this.visited.add(place);
      this.prices?.freeze(this.prices.collectFreeze);
      out.push({ type: 'collected', index: this.index, place });
    });
    return out;
  }

  /** El cartel corre más lento por cada súper tomado; con todos, quieto. */
  private stepPrices(dt: number, world: MissionWorld): MissionOutput[] | 'over' {
    const rules = this.script.prices;
    if (!this.prices || !rules) return [];
    const stores = rules.stores ?? [];
    const held = stores.filter((at) => {
      const p = world.presence(at, rules.storeRadius ?? defaultHoldRadius);
      return p.player > 0 && p.enemy === 0;
    }).length;
    const pace = stores.length ? 1 - held / stores.length : 1;
    const out: MissionOutput[] = [];
    for (const event of this.prices.step(dt, pace)) {
      if (event.type === 'priceOver') return 'over';
      out.push(event);
    }
    return out;
  }

  /** La alarma sube mientras te ven; si suena demasiadas veces, se pierde. */
  private stepAlarm(dt: number, world: MissionWorld): MissionOutput[] | 'over' {
    if (!this.alarm || !this.script.alarm) return [];
    if (!this.alarm.step(dt, world.spotted ?? 0)) return [];
    const { trips } = this.alarm.snapshot();
    const limit = this.script.alarm.tripsToLose;
    if (limit !== undefined && trips >= limit) return 'over';
    return [{ type: 'alarm', trips }];
  }

  /** El reloj de recortes corre; cada ministerio que se recupera devuelve lo último cortado. */
  private stepCuts(dt: number, world: MissionWorld): MissionOutput[] {
    const rules = this.script.cuts;
    if (!this.cuts || !this.offices || !rules) return [];
    const out: MissionOutput[] = [];
    const holding = (rules.offices ?? []).map((at) => {
      const p = world.presence(at, rules.officeRadius ?? defaultHoldRadius);
      return p.player > 0 && p.enemy === 0;
    });
    this.offices.step(dt, holding).forEach((office) => {
      const change = this.cuts!.restore();
      out.push({ type: 'restore', kind: change.type === 'restore' ? change.kind : null, office });
    });
    this.cuts.step(dt).forEach((change) => {
      if (change.type === 'cut') out.push({ type: 'cut', kind: change.kind });
    });
    return out;
  }

  /**
   * ¿Ya no hay nada que esperar en un paso de sostener/aguantar? No viene ninguna oleada más,
   * ningún rival está en camino y no queda ninguno cerca de los lugares (o no queda ninguno).
   * Entonces el reloj corre a `clearPace`: la dificultad es pelear, no esperar.
   */
  private isQuiet(step: MissionStep, world: MissionWorld): boolean {
    const objective = step.objective;
    if (objective.kind !== 'hold' && objective.kind !== 'holdAll' && objective.kind !== 'survive') return false;
    if (!this.wavesSettled) return false;
    if (world.enemyAlive === 0) return true;
    if (objective.kind === 'survive' || (world.enemyIncoming ?? 0) > 0) return false;
    const places = objective.kind === 'hold' ? [objective.at] : objective.at;
    return places.every((at) => {
      const near = world.presence(at, clearRadius);
      return near.player > 0 && near.enemy === 0;
    });
  }

  /** Sostener: suma con tropa propia y sin rivales; sin nadie propio se enfría despacio. */
  private trackHold(step: MissionStep, world: MissionWorld, dt: number): void {
    const objective = step.objective;
    if (objective.kind !== 'hold' && objective.kind !== 'holdAll') return;
    const places = objective.kind === 'hold' ? [objective.at] : objective.at;
    const presence = places.map((at) => world.presence(at, objective.radius ?? defaultHoldRadius));
    if (presence.every((p) => p.player > 0 && p.enemy === 0)) this.held += dt;
    else if (presence.every((p) => p.player === 0)) this.held = Math.max(0, this.held - dt * holdDecay);
  }

  /**
   * "Derrotá N": si ya no quedan tantos rivales (cayeron en un paso anterior o los bajó otra cosa)
   * y no viene ninguna oleada más, alcanza con los que hay. Así el paso nunca se traba.
   */
  private defeatTarget(count: number, world: MissionWorld): number {
    if (!this.wavesSettled || world.enemyAlive === undefined) return count;
    return Math.min(count, this.kills + world.enemyAlive);
  }

  /** Igual para el festejo: no se piden más amontonamientos de los que quedan por abrir. */
  private cheerTarget(count: number, world: MissionWorld): number {
    if (!this.wavesSettled || world.crowdsClosed === undefined) return count;
    return Math.min(count, this.cheeredInStep(world) + world.crowdsClosed);
  }

  private wavesPending(step: MissionStep): boolean {
    return this.wavesFired < (step.waves?.length ?? 0);
  }

  /** Amontonamientos abiertos desde que empezó el paso. */
  private cheeredInStep(world: MissionWorld): number {
    const now = world.cheered ?? 0;
    return now - (this.cheerBase ?? now);
  }

  /** Cuántos de la escolta tienen que llegar. */
  private escortNeeded(objective: Extract<MissionStep['objective'], { kind: 'escort' }>, world: MissionWorld): number {
    return Math.max(1, Math.ceil((objective.share ?? 1) * world.tagSpawned(objective.tag) - 1e-9));
  }

  private lossOf(step: MissionStep, world: MissionWorld): LossReason | null {
    if (this.script.timeLimit !== undefined && this.elapsed >= this.script.timeLimit) return 'time';
    if (this.elapsed > wipeGrace && world.playerAlive <= 0) return 'wiped';
    const objective = step.objective;
    if (objective.kind === 'escort' && world.tagSpawned(objective.tag) > 0) {
      const radius = objective.radius ?? defaultReachRadius;
      if (world.tagArrived(objective.tag, objective.at, radius) + world.tagAlive(objective.tag) < this.escortNeeded(objective, world)) return 'escort';
    }
    return null;
  }

  /** Lo que falta, en la unidad del paso (casillas no: un lugar se alcanza o no). */
  private left(step: MissionStep, world: MissionWorld): number | null {
    const objective = step.objective;
    switch (objective.kind) {
      case 'hold':
      case 'holdAll':
        return Math.max(0, Math.ceil(objective.seconds - this.held));
      case 'escort':
        return Math.max(0, this.escortNeeded(objective, world) - world.tagArrived(objective.tag, objective.at, objective.radius ?? defaultReachRadius));
      case 'recruit':
        return Math.max(0, objective.count - world.joined(objective.tag));
      case 'survive':
        return Math.max(0, Math.ceil(objective.seconds - this.survived));
      case 'defeat':
        return Math.max(0, this.defeatTarget(objective.count, world) - this.kills);
      case 'destroy':
        return world.tagAlive(objective.tag);
      case 'collect':
        return objective.at.length - this.visited.size;
      case 'offices':
        return Math.max(0, objective.count - (this.offices?.claimed ?? 0));
      case 'cheer':
        return Math.max(0, this.cheerTarget(objective.count, world) - this.cheeredInStep(world));
      default:
        return null;
    }
  }

  private ratio(step: MissionStep, world: MissionWorld): number {
    const objective = step.objective;
    switch (objective.kind) {
      case 'reach':
        return world.presence(objective.at, objective.radius ?? defaultReachRadius).player > 0 ? 1 : 0;
      case 'escort':
        return world.tagSpawned(objective.tag) === 0 ? 0 : Math.min(1, world.tagArrived(objective.tag, objective.at, objective.radius ?? defaultReachRadius) / this.escortNeeded(objective, world));
      case 'recruit':
        return Math.min(1, world.joined(objective.tag) / objective.count);
      case 'hold':
      case 'holdAll':
        return Math.min(1, this.held / objective.seconds);
      case 'survive':
        return Math.min(1, this.survived / objective.seconds);
      case 'defeat':
        return fraction(this.kills, this.defeatTarget(objective.count, world));
      case 'collect':
        return this.visited.size / objective.at.length;
      case 'offices':
        return Math.min(1, (this.offices?.claimed ?? 0) / objective.count);
      case 'cheer':
        return fraction(this.cheeredInStep(world), this.cheerTarget(objective.count, world));
      case 'destroy': {
        const spawned = world.tagSpawned(objective.tag);
        return spawned === 0 ? 0 : 1 - world.tagAlive(objective.tag) / spawned;
      }
      default:
        return 0;
    }
  }
}
