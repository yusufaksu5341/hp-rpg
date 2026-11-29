import { describe, expect, it } from 'vitest';
import { SaveSystem, type KeyValueStorage } from '../../src/core/save';
import { SAVE_VERSION } from '../../src/core/state';
import { newGame } from '../helpers';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const game = () => newGame({ name: 'Elara', race: 'human_wizard', seed: 9, now: 500 });

describe('SaveSystem', () => {
  it('round-trips a game through a slot', () => {
    const saves = new SaveSystem(new MemoryStorage(), { now: () => 1234 });
    saves.save(1, game());
    expect(saves.load(1)).toEqual({ ok: true, state: game() });
  });

  it('reports an empty slot', () => {
    expect(new SaveSystem(new MemoryStorage()).load(2)).toEqual({ ok: false, reason: 'empty' });
  });

  it('reports corrupt JSON without throwing', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage);
    storage.setItem(saves.keyFor(3), '{not json');
    expect(saves.load(3)).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('reports valid JSON with the wrong shape as corrupt', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage);
    storage.setItem(saves.keyFor('auto'), JSON.stringify({ version: 1, state: { hello: 1 } }));
    expect(saves.load('auto')).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('refuses a save from a newer version', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage);
    storage.setItem(
      saves.keyFor(1),
      JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 0, state: game() }),
    );
    expect(saves.load(1)).toEqual({ ok: false, reason: 'future_version' });
  });

  it('applies migrations from an older version', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage, {
      migrations: {
        // Pretend v2 saves had no factions field.
        2: (old) => ({ ...(old as object), version: 3, factions: {} }),
        3: (old) => ({ ...(old as object), version: 4 }),
        4: (old) => ({ ...(old as object), version: 5 }),
      },
    });
    const { factions: _drop, ...v2 } = { ...game(), version: 2 };
    storage.setItem(saves.keyFor(2), JSON.stringify({ version: 2, savedAt: 0, state: v2 }));
    const result = saves.load(2);
    expect(result.ok && result.state.factions).toEqual({});
    expect(result.ok && result.state.version).toBe(5);
  });

  it('reports a missing migration as corrupt', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage, { migrations: {} });
    storage.setItem(saves.keyFor(2), JSON.stringify({ version: 2, savedAt: 0, state: game() }));
    expect(saves.load(2)).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('returns storage_error when the storage throws on write', () => {
    const storage = new MemoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(new SaveSystem(storage).save(1, game())).toEqual({ ok: false, reason: 'storage_error' });
  });

  it('lists all four slots with summaries', () => {
    const saves = new SaveSystem(new MemoryStorage(), { now: () => 42 });
    saves.save('auto', game());
    const list = saves.list();
    expect(list.map((s) => s.slot)).toEqual(['auto', 1, 2, 3]);
    expect(list[0]).toEqual({
      slot: 'auto', empty: false, savedAt: 42, name: 'Elara', race: 'human_wizard', floor: 0, status: 'active',
    });
    expect(list[1]).toEqual({ slot: 1, empty: true });
  });

  it('deletes a slot', () => {
    const saves = new SaveSystem(new MemoryStorage());
    saves.save(1, game());
    saves.delete(1);
    expect(saves.load(1)).toEqual({ ok: false, reason: 'empty' });
  });
});
