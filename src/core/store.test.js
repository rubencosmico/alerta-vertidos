import { describe, it, expect, vi } from 'vitest';
import { createStore } from './store.js';

describe('core/store', () => {
  it('notifies subscribers on state updates and stops after unsubscribe', () => {
    const store = createStore({ count: 0, theme: 'light' });
    const listener = vi.fn();
    const unsub = store.subscribe(listener);

    store.setState({ count: 1 });
    expect(store.getState()).toEqual({ count: 1, theme: 'light' });
    expect(listener).toHaveBeenCalledTimes(1);

    store.setState((prev) => ({ count: prev.count + 2 }));
    expect(store.getState().count).toBe(3);

    unsub();
    store.setState({ count: 9 });
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
