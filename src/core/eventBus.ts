import type { SkillCheckResult } from './dice';

type Listener<T> = (payload: T) => void;

/** Small typed pub/sub so modules can react to each other without direct imports. */
export class EventBus<E extends Record<string, unknown>> {
  private listeners = new Map<keyof E, Set<Listener<never>>>();

  /** Called when a listener throws; defaults to console.error. */
  onError: (error: unknown, event: keyof E) => void = (error, event) =>
    console.error(`[EventBus] listener for "${String(event)}" threw`, error);

  on<K extends keyof E>(event: K, fn: Listener<E[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<never>);
    return () => {
      set.delete(fn as Listener<never>);
    };
  }

  once<K extends keyof E>(event: K, fn: Listener<E[K]>): void {
    const off = this.on(event, (payload) => {
      off();
      fn(payload);
    });
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    // Copy so listeners can (un)subscribe while we iterate.
    for (const fn of [...set] as Listener<E[K]>[]) {
      try {
        fn(payload);
      } catch (error) {
        this.onError(error, event);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

/** Events shared across game modules. */
export type GameEvents = {
  checkRolled: { skill: string; result: SkillCheckResult };
  resourceChanged: { key: string; from: number; to: number };
  flagSet: { flag: string; value: boolean | number | string };
  companionJoined: { id: string };
  companionLeft: { id: string; reason: 'left' | 'died' | 'betrayed' | 'story' };
};
