import { describe, expect, it, vi } from 'vitest';
import { createStore } from '../src/core/store';

describe('store', () => {
  it('notifica solo cuando algo cambia', () => {
    const store = createStore({ gold: 0, name: 'a' });
    const listener = vi.fn();
    store.subscribe(listener);
    store.setState({ gold: 0 });
    expect(listener).not.toHaveBeenCalled();
    store.setState((s) => ({ gold: s.gold + 10 }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getState().gold).toBe(10);
  });

  it('select escucha solo su porción del estado', () => {
    const store = createStore({ gold: 0, name: 'a' });
    const onGold = vi.fn();
    const unsub = store.select((s) => s.gold, onGold);
    store.setState({ name: 'b' });
    expect(onGold).not.toHaveBeenCalled();
    store.setState({ gold: 5 });
    expect(onGold).toHaveBeenCalledWith(5, 0);
    unsub();
    store.setState({ gold: 6 });
    expect(onGold).toHaveBeenCalledTimes(1);
  });
});
