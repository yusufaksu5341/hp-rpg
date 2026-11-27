import { KEY_PREFIX, type KeyValueStorage } from '../core/save';

/** In-memory fallback so the game still runs when localStorage is blocked. */
export class MemoryStorage implements KeyValueStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/** Browser localStorage, or an in-memory fallback (private mode, blocked site data). */
export function browserStorage(): { storage: KeyValueStorage; persistent: boolean } {
  try {
    const s = globalThis.localStorage;
    const probe = `${KEY_PREFIX}probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return { storage: s, persistent: true };
  } catch {
    return { storage: new MemoryStorage(), persistent: false };
  }
}
