import { SAVE_VERSION, isRaceId, type GameState } from './state';

/** The subset of the Web Storage API we need; injected so the core stays testable. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SlotId = 'auto' | 1 | 2 | 3;
export const SLOT_IDS: readonly SlotId[] = ['auto', 1, 2, 3];

/** Upgrades a state saved at version N to version N + 1. */
export type Migration = (old: unknown) => unknown;

export type LoadResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: 'empty' | 'corrupt' | 'future_version' };

export type SaveResult = { ok: true } | { ok: false; reason: 'storage_error' };

export type SlotInfo =
  | { slot: SlotId; empty: true }
  | { slot: SlotId; empty: false; savedAt: number; name: string; race: string; floor: number; status: string };

interface Envelope {
  version: number;
  savedAt: number;
  state: unknown;
}

export const KEY_PREFIX = 'hp-rpg:save:';

export class SaveSystem {
  private readonly migrations: Record<number, Migration>;
  private readonly now: () => number;

  constructor(
    private readonly storage: KeyValueStorage,
    opts: { migrations?: Record<number, Migration>; now?: () => number } = {},
  ) {
    this.migrations = opts.migrations ?? {};
    this.now = opts.now ?? Date.now;
  }

  keyFor(slot: SlotId): string {
    return `${KEY_PREFIX}${slot}`;
  }

  save(slot: SlotId, state: GameState): SaveResult {
    const envelope: Envelope = { version: SAVE_VERSION, savedAt: this.now(), state };
    try {
      this.storage.setItem(this.keyFor(slot), JSON.stringify(envelope));
      return { ok: true };
    } catch {
      return { ok: false, reason: 'storage_error' };
    }
  }

  load(slot: SlotId): LoadResult {
    const loaded = this.readEnvelope(slot);
    if (!loaded.ok) return loaded;
    const { envelope } = loaded;
    if (envelope.version > SAVE_VERSION) return { ok: false, reason: 'future_version' };

    let state = envelope.state;
    for (let v = envelope.version; v < SAVE_VERSION; v++) {
      const migrate = this.migrations[v];
      if (!migrate) return { ok: false, reason: 'corrupt' };
      try {
        state = migrate(state);
      } catch {
        return { ok: false, reason: 'corrupt' };
      }
    }
    return isGameState(state) ? { ok: true, state } : { ok: false, reason: 'corrupt' };
  }

  list(): SlotInfo[] {
    return SLOT_IDS.map((slot): SlotInfo => {
      const loaded = this.readEnvelope(slot);
      if (!loaded.ok || !isGameState(loaded.envelope.state)) return { slot, empty: true };
      const { savedAt, state } = loaded.envelope;
      return {
        slot,
        empty: false,
        savedAt,
        name: state.player.name,
        race: state.player.race,
        floor: state.position ? state.position.row + 1 : 0,
        status: state.status,
      };
    });
  }

  delete(slot: SlotId): void {
    this.storage.removeItem(this.keyFor(slot));
  }

  private readEnvelope(
    slot: SlotId,
  ): { ok: true; envelope: Envelope } | { ok: false; reason: 'empty' | 'corrupt' } {
    let raw: string | null;
    try {
      raw = this.storage.getItem(this.keyFor(slot));
    } catch {
      return { ok: false, reason: 'corrupt' };
    }
    if (raw === null) return { ok: false, reason: 'empty' };
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isEnvelope(parsed)) return { ok: false, reason: 'corrupt' };
      return { ok: true, envelope: parsed };
    } catch {
      return { ok: false, reason: 'corrupt' };
    }
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isEnvelope(v: unknown): v is Envelope {
  return (
    isObject(v) &&
    Number.isInteger(v.version) &&
    (v.savedAt === undefined || typeof v.savedAt === 'number') &&
    'state' in v
  );
}

/** Structural check: enough to trust the fields the game reads first. */
function isGameState(v: unknown): v is GameState {
  if (!isObject(v)) return false;
  const { player, map } = v;
  return (
    v.version === SAVE_VERSION &&
    typeof v.seed === 'number' &&
    typeof v.rngState === 'number' &&
    typeof v.hp === 'number' &&
    typeof v.maxHp === 'number' &&
    typeof v.galleons === 'number' &&
    Array.isArray(v.spells) &&
    Array.isArray(v.boons) &&
    Array.isArray(v.party) &&
    ['active', 'won', 'dead'].includes(v.status as string) &&
    isObject(v.flags) &&
    isObject(v.factions) &&
    isObject(map) &&
    Array.isArray(map.nodes) &&
    isObject(player) &&
    typeof player.name === 'string' &&
    isRaceId(player.race) &&
    isObject(player.abilities) &&
    isObject(player.avatar)
  );
}
