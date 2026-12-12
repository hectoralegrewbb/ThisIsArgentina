import type { OrderKind } from '../units/orders';

/** Bus de eventos tipado para cosas que pasan una vez (FX, banners), no para estado. */
export interface GameEvents {
  abilityCast: { abilityId: string; slot: number };
  levelUp: { level: number; abilityName: string };
  unitProduced: { unitId: string };
  resourceGain: { gold: number; influence: number; worldX: number; worldY: number };
  denied: { reason: string };
  centerCamera: undefined;
  cameraJump: { u: number; v: number };
  /** Orden sin destino (defender, guardia, volver, detener): la escena la ejecuta ya. */
  orderRequested: { kind: OrderKind };
  orderIssued: { kind: OrderKind; count: number };
  selectAllRequested: undefined;
  /** Desde el HUD: quedarse solo con estas unidades (tocar un retrato). */
  selectIdsRequested: { ids: string[] };
  groupAssign: { slot: number };
  groupRecall: { slot: number };
  /** Aviso informativo corto (no es un error). */
  notice: { text: string };
}

type Handler<P> = (payload: P) => void;

export class EventBus<E extends object> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler as Handler<never>);
    this.handlers.set(event, set);
    return () => set.delete(handler as Handler<never>);
  }

  emit<K extends keyof E>(event: K, ...args: E[K] extends undefined ? [] : [E[K]]): void {
    this.handlers.get(event)?.forEach((handler) => (handler as Handler<E[K] | undefined>)(args[0]));
  }
}

export const createGameEvents = (): EventBus<GameEvents> => new EventBus<GameEvents>();
