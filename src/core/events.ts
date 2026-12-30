import type { Difficulty } from '../match/rules';
import type { UpgradeId } from '../match/shop';
import type { TroopKind } from '../units/troops';
import type { OrderKind } from '../units/orders';
import type { StoryLine } from '../story/missionScript';
import type { EndPhase, MatchReason, Team } from './gameState';

/** Bus de eventos tipado para cosas que pasan una vez (FX, banners), no para estado. */
export interface GameEvents {
  abilityCast: { abilityId: string; slot: number };
  levelUp: { level: number; abilityName: string };
  /** Se pagó y entró a la cola del Centro de Mando. */
  productionQueued: { kind: TroopKind };
  /** Se pagó un edificio en un lugar elegido: la escena arranca la obra ahí. */
  buildRequested: { buildingId: string; col: number; row: number };
  /** Botón "Colocar aquí" del HUD (táctil): la escena confirma el lugar marcado. */
  placementConfirm: undefined;
  /** Se entró o salió de la pausa. */
  pauseChanged: { paused: boolean };
  resourceGain: { influence: number; worldX: number; worldY: number };
  denied: { reason: string };
  centerCamera: undefined;
  /** Tocar el recuadro de seguimiento: la cámara grande va ahí y el recuadro muestra donde estaba. */
  followSwap: undefined;
  /** Girar el mundo un cuarto: 1 en el sentido del reloj, -1 al revés. */
  viewTurn: { direction: 1 | -1 };
  /** Minimapa: ir a un lugar. `glide` false = la cámara lo sigue al instante (barrido con el dedo). */
  cameraJump: { u: number; v: number; glide: boolean };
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
  /** Aviso importante de la partida (tono bueno o malo). */
  alert: { text: string; tone: 'good' | 'bad' };
  pointChanged: { name: string; team: Team | null; previous: Team | null };
  matchEnded: { phase: EndPhase; reason: MatchReason };
  rematch: { difficulty: Difficulty };
  /** Pedido de abrir el modo historia; con capítulo, abre directo su charla previa. */
  storyRequested: { chapterId: string | null };
  /** Una misión hace hablar a sus personajes (la burbuja de diálogo los muestra en orden). */
  storyLines: { lines: StoryLine[] };
  /** La burbuja de diálogo "habla": un bip con el tono de quien dice la línea. */
  voiceBlip: { pitch: 'low' | 'mid' | 'high' };
  /** Sonido suelto de la interfaz que no vibra (recortes de diario, estrellas que caen). */
  uiSound: { id: 'clipping' | 'chime' | 'coin' | 'levelUp' };
  /** Pedido de abrir la guía "Cómo jugar" (desde el menú o la pausa). */
  helpRequested: undefined;
  /** Se compró un nivel de mejora en la tienda. */
  upgradeBought: { id: UpgradeId; tier: number };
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
