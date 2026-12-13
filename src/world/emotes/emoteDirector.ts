import type { Team } from '../../core/teams';

/** Íconos de los globos (cada uno es un frame de la tira `emotes`). */
export const emoteKinds = [
  'heart', 'alert', 'question', 'dots', 'music', 'laugh', 'sweat', 'tear', 'star', 'angry', 'idea', 'mate', 'choripan', 'flag',
] as const;
export type EmoteKind = (typeof emoteKinds)[number];

/** Lo que el director necesita saber de cada tropa (posición en casillas). */
export interface EmoteActor {
  id: string;
  team: Team;
  col: number;
  row: number;
  idle: boolean;
}

export interface EmoteShow {
  unitId: string;
  kind: EmoteKind;
  durationMs: number;
}

export interface EmoteTuning {
  /** Globos a la vez en todo el mapa (más es ruido y costo). */
  maxActive: number;
  showMs: number;
  /** Calma necesaria para que un golpe vuelva a sacar el "!". */
  hurtCalmMs: number;
  /** Quieto este tiempo, ya puede ponerse a charlar. */
  chatIdleMs: number;
  chatRange: number;
  chatCooldownMs: number;
  chatLineMs: number;
  /** Solo y quieto este tiempo: "…". */
  loneIdleMs: number;
  loneCooldownMs: number;
  griefRange: number;
  heartCooldownMs: number;
}

export const defaultEmoteTuning: EmoteTuning = {
  maxActive: 8,
  showMs: 1300,
  hurtCalmMs: 7000,
  chatIdleMs: 8000,
  chatRange: 2.2,
  chatCooldownMs: 25000,
  chatLineMs: 1250,
  loneIdleMs: 12000,
  loneCooldownMs: 30000,
  griefRange: 3.5,
  heartCooldownMs: 8000,
};

/** Temas de charla: quien arranca dice el primero, el otro contesta con alguno del resto. */
const chatTopics: readonly (readonly EmoteKind[])[] = [
  ['mate', 'heart', 'laugh'],
  ['choripan', 'heart', 'laugh'],
  ['flag', 'music', 'star'],
  ['question', 'idea', 'dots'],
  ['angry', 'sweat', 'laugh'],
  ['idea', 'question', 'star'],
  ['music', 'laugh', 'heart'],
];

interface Pending {
  at: number;
  show: EmoteShow;
  /** Línea de una charla: se cae si la charla se corta. */
  chatId?: number;
}

interface Chat {
  id: number;
  members: [string, string];
  endsAt: number;
}

type Random = () => number;

/**
 * Decide qué globo muestra cada tropa y cuándo (puro, sin Phaser): sustos al primer golpe,
 * corazones al curarse, lágrimas al caer un compañero, festejo al final y charlas entre
 * vecinos que quedaron quietos.
 */
export class EmoteDirector {
  private readonly tuning: EmoteTuning;
  private queue: Pending[] = [];
  private readonly activeUntil = new Map<string, number>();
  private readonly lastHurt = new Map<string, number>();
  private readonly heartReadyAt = new Map<string, number>();
  private readonly idleSince = new Map<string, number>();
  private readonly chatReadyAt = new Map<string, number>();
  private readonly loneReadyAt = new Map<string, number>();
  private readonly last = new Map<string, EmoteActor>();
  private chats: Chat[] = [];
  private chatCounter = 0;

  constructor(tuning: Partial<EmoteTuning> = {}, private readonly random: Random = Math.random) {
    this.tuning = { ...defaultEmoteTuning, ...tuning };
  }

  /** Primer golpe después de un rato tranquilo: "!". */
  hurt(unitId: string, now: number): void {
    const previous = this.lastHurt.get(unitId);
    this.lastHurt.set(unitId, now);
    this.cancelChatsOf(unitId);
    if (previous !== undefined && now - previous < this.tuning.hurtCalmMs) return;
    this.push(unitId, 'alert', now);
  }

  /** Corazón al curarse (no en cada tic de un aura: una vez cada tanto por tropa). */
  healed(unitIds: readonly string[], now: number): void {
    unitIds
      .filter((id) => (this.heartReadyAt.get(id) ?? 0) <= now)
      .slice(0, 3)
      .forEach((id, i) => {
        this.heartReadyAt.set(id, now + this.tuning.heartCooldownMs);
        this.push(id, 'heart', now + i * 120);
      });
  }

  /** Cayó una tropa: los dos compañeros más cercanos lloran (o se enojan). */
  died(unitId: string, now: number): void {
    const dead = this.last.get(unitId);
    this.forget(unitId);
    if (!dead) return;
    const near = [...this.last.values()]
      .filter((a) => a.team === dead.team && distance(a, dead) <= this.tuning.griefRange)
      .sort((a, b) => distance(a, dead) - distance(b, dead))
      .slice(0, 2);
    near.forEach((a, i) => this.push(a.id, this.random() < 0.7 ? 'tear' : 'angry', now + 200 + i * 220));
  }

  /** Fin de partida: los que ganan festejan, los que pierden lloran, de a uno. */
  celebrate(happy: (team: Team) => boolean, now: number): void {
    this.queue = this.queue.filter((p) => p.chatId === undefined);
    this.chats = [];
    const actors = [...this.last.values()];
    const cheers: EmoteKind[] = ['star', 'music', 'laugh', 'flag'];
    const tears: EmoteKind[] = ['tear', 'sweat'];
    shuffle(actors, this.random)
      .slice(0, this.tuning.maxActive)
      .forEach((a, i) => {
        const pool = happy(a.team) ? cheers : tears;
        this.push(a.id, pool[Math.floor(this.random() * pool.length)], now + 150 + i * 170, 1800);
      });
  }

  forget(unitId: string): void {
    this.cancelChatsOf(unitId);
    this.last.delete(unitId);
    this.lastHurt.delete(unitId);
    this.heartReadyAt.delete(unitId);
    this.idleSince.delete(unitId);
    this.chatReadyAt.delete(unitId);
    this.loneReadyAt.delete(unitId);
    this.activeUntil.delete(unitId);
    this.queue = this.queue.filter((p) => p.show.unitId !== unitId);
  }

  /** Mira quién está quieto: arma charlas entre vecinos y "…" a los que esperan solos. */
  observe(actors: readonly EmoteActor[], now: number): void {
    const present = new Set<string>();
    actors.forEach((a) => {
      present.add(a.id);
      this.last.set(a.id, a);
      if (!a.idle) {
        this.idleSince.delete(a.id);
        this.cancelChatsOf(a.id);
      } else if (!this.idleSince.has(a.id)) {
        this.idleSince.set(a.id, now);
      }
    });
    [...this.last.keys()].filter((id) => !present.has(id)).forEach((id) => this.forget(id));
    this.chats = this.chats.filter((c) => c.endsAt > now);
    this.startChats(actors, now);
    this.loneSighs(actors, now);
  }

  /** Globos que tocan ahora, sin pasarse del máximo en pantalla. */
  drain(now: number): EmoteShow[] {
    this.activeUntil.forEach((until, id) => {
      if (until <= now) this.activeUntil.delete(id);
    });
    const due = this.queue.filter((p) => p.at <= now).sort((a, b) => a.at - b.at);
    if (due.length === 0) return [];
    this.queue = this.queue.filter((p) => p.at > now);
    const shown: EmoteShow[] = [];
    due.forEach(({ show }) => {
      if (!this.activeUntil.has(show.unitId) && this.activeUntil.size >= this.tuning.maxActive) return;
      this.activeUntil.set(show.unitId, now + show.durationMs);
      shown.push(show);
    });
    return shown;
  }

  /** Charlas en curso (para tests y depuración). */
  activeChats(): ReadonlyArray<{ members: readonly [string, string] }> {
    return this.chats;
  }

  private startChats(actors: readonly EmoteActor[], now: number): void {
    const { chatIdleMs, chatRange, chatCooldownMs, chatLineMs } = this.tuning;
    const ready = actors.filter((a) => this.readyToChat(a, now, chatIdleMs));
    const taken = new Set<string>();
    for (const a of ready) {
      if (taken.has(a.id)) continue;
      const partner = ready.find((b) => b.id !== a.id && !taken.has(b.id) && b.team === a.team && distance(a, b) <= chatRange);
      if (!partner) continue;
      taken.add(a.id).add(partner.id);
      const lines = 3 + Math.floor(this.random() * 3);
      const topic = chatTopics[Math.floor(this.random() * chatTopics.length)];
      const id = ++this.chatCounter;
      const start = now + 200;
      for (let i = 0; i < lines; i += 1) {
        const speaker = i % 2 === 0 ? a.id : partner.id;
        const kind = i === 0 ? topic[0] : topic[1 + Math.floor(this.random() * (topic.length - 1))];
        this.queue.push({ at: start + i * chatLineMs, chatId: id, show: { unitId: speaker, kind, durationMs: chatLineMs - 150 } });
      }
      const endsAt = start + lines * chatLineMs;
      this.chats.push({ id, members: [a.id, partner.id], endsAt });
      this.chatReadyAt.set(a.id, endsAt + chatCooldownMs).set(partner.id, endsAt + chatCooldownMs);
      this.loneReadyAt.set(a.id, endsAt + chatCooldownMs).set(partner.id, endsAt + chatCooldownMs);
    }
  }

  private loneSighs(actors: readonly EmoteActor[], now: number): void {
    actors.forEach((a) => {
      const since = this.idleSince.get(a.id);
      if (since === undefined || now - since < this.tuning.loneIdleMs) return;
      if (this.inChat(a.id) || (this.loneReadyAt.get(a.id) ?? 0) > now) return;
      this.loneReadyAt.set(a.id, now + this.tuning.loneCooldownMs);
      this.push(a.id, this.random() < 0.75 ? 'dots' : 'question', now);
    });
  }

  private readyToChat(a: EmoteActor, now: number, idleMs: number): boolean {
    const since = this.idleSince.get(a.id);
    return since !== undefined && now - since >= idleMs && !this.inChat(a.id) && (this.chatReadyAt.get(a.id) ?? 0) <= now;
  }

  private inChat(id: string): boolean {
    return this.chats.some((c) => c.members.includes(id));
  }

  private cancelChatsOf(unitId: string): void {
    const gone = this.chats.filter((c) => c.members.includes(unitId)).map((c) => c.id);
    if (gone.length === 0) return;
    this.chats = this.chats.filter((c) => !gone.includes(c.id));
    this.queue = this.queue.filter((p) => p.chatId === undefined || !gone.includes(p.chatId));
  }

  private push(unitId: string, kind: EmoteKind, at: number, durationMs = this.tuning.showMs): void {
    this.queue.push({ at, show: { unitId, kind, durationMs } });
  }
}

function distance(a: { col: number; row: number }, b: { col: number; row: number }): number {
  return Math.hypot(a.col - b.col, a.row - b.row);
}

function shuffle<T>(items: T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
