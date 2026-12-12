/**
 * Store mínimo y tipado. Reemplaza a Zustand/Redux: Phaser ya maneja escenas e input,
 * acá solo necesitamos un estado compartido entre el mundo (Phaser) y el HUD (DOM).
 */
export type Listener<T> = (state: T, prev: T) => void;
export type Updater<T> = Partial<T> | ((state: T) => Partial<T>);

export interface Store<T> {
  getState(): T;
  setState(updater: Updater<T>): void;
  subscribe(listener: Listener<T>): () => void;
  /** Escucha solo cuando cambia el valor elegido (comparación por referencia). */
  select<S>(selector: (state: T) => S, onChange: (value: S, prev: S) => void): () => void;
}

export function createStore<T extends object>(initialState: T): Store<T> {
  let state = initialState;
  const listeners = new Set<Listener<T>>();

  const getState = (): T => state;

  const setState = (updater: Updater<T>): void => {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    const changed = Object.keys(patch).some(
      (key) => !Object.is((patch as Record<string, unknown>)[key], (state as Record<string, unknown>)[key]),
    );
    if (!changed) return;
    const prev = state;
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener(state, prev));
  };

  const subscribe = (listener: Listener<T>): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const select = <S>(selector: (state: T) => S, onChange: (value: S, prev: S) => void): (() => void) =>
    subscribe((next, prev) => {
      const nextValue = selector(next);
      const prevValue = selector(prev);
      if (!Object.is(nextValue, prevValue)) onChange(nextValue, prevValue);
    });

  return { getState, setState, subscribe, select };
}
