# M0 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable browser project skeleton with a tested rules core: seeded RNG, d20 dice/skill checks, typed event bus, game state and a versioned save system.

**Architecture:** Pure TypeScript rules in `src/core/` with no Phaser imports, unit-tested with Vitest. Phaser 4 only renders (`src/scenes/`). Content lives in `content/` (empty in M0).

**Tech Stack:** Node 26, TypeScript 7.0, Vite 8.4, Phaser 4.2.1, Vitest 5.1, inkjs 2.4 (installed now, used in M1).

**Spec:** `docs/ARCHITECTURE.md`

## Global Constraints

- Core modules (`src/core/**`) must not import Phaser or touch `window`/`localStorage` directly (storage is injected).
- All randomness goes through `Rng`; `Math.random` is forbidden in `src/core`.
- DC ladder: 5 / 10 / 15 / 20 / 25. Natural 20 = critical success, natural 1 = critical failure, regardless of modifiers.
- Save format carries `version: number`; current `SAVE_VERSION = 1`; 3 slots + 1 autosave slot.
- Commits: English messages, Conventional Commits style, author `yusufaksu5341`, no co-author trailers.

## Review Focus

- Malformed dice notation (`"abc"`, `"0d6"`, `"2d0"`, `""`) → throws `DiceNotationError`, never returns NaN.
- Corrupted save JSON or a save from a newer version → `load()` returns `{ ok: false, reason }`, never throws.
- Restoring RNG state mid-sequence → subsequent rolls identical to the original run.
- Advantage/disadvantage with a natural 1 or 20 on the kept die → crit rules use the kept die.
- `successChance` at extremes (needed roll ≤ 1 or > 20) → clamps to 5%..95% because nat 1/20 always apply.

---

### Task 1: Project scaffold

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.ts`, `src/scenes/BootScene.ts`

- [ ] Write configs; scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `typecheck`.
- [ ] `src/main.ts` creates a `Phaser.Game` (1280×720, `Scale.FIT`) with `BootScene` showing the title.
- [ ] Verify: `npm run build` succeeds. Commit `chore: scaffold Vite + TypeScript + Phaser 4 project`.

### Task 2: Seeded RNG

**Files:** `src/core/rng.ts`, `tests/core/rng.test.ts`

**Produces:** `class Rng { constructor(seed: number); next(): number /*[0,1)*/; int(min: number, max: number): number /*inclusive*/; getState(): number; static fromState(s: number): Rng }`

- [ ] Tests: same seed → same 100-value sequence; `int(1,20)` stays in range over 10k draws and hits both ends; `fromState(getState())` mid-sequence continues identically.
- [ ] Implement mulberry32. Run tests → PASS. Commit `feat(core): add seeded mulberry32 RNG`.

### Task 3: Dice and skill checks

**Files:** `src/core/dice.ts`, `tests/core/dice.test.ts`

**Consumes:** `Rng`
**Produces:**
- `type RollMode = 'normal' | 'advantage' | 'disadvantage'`
- `class DiceNotationError extends Error`
- `rollDie(rng: Rng, sides: number): number`
- `rollD20(rng: Rng, mode?: RollMode): { kept: number; rolls: number[] }`
- `rollNotation(rng: Rng, notation: string): { total: number; rolls: number[]; modifier: number }` — supports `NdM`, `NdM+K`, `NdM-K`, `dM`
- `type CheckOutcome = 'critical_success' | 'success' | 'failure' | 'critical_failure'`
- `skillCheck(rng: Rng, opts: { modifier: number; dc: number; mode?: RollMode }): { natural: number; rolls: number[]; total: number; dc: number; outcome: CheckOutcome }`
- `successChance(modifier: number, dc: number, mode?: RollMode): number` — 0..1, exact

- [ ] Tests: Review Focus items 1, 4, 5; `successChance(0, 11)` = 0.5; advantage `successChance(0,11)` = 0.75; outcome success when total ≥ dc.
- [ ] Implement; run → PASS. Commit `feat(core): add d20 dice roller and skill checks`.

### Task 4: Event bus

**Files:** `src/core/eventBus.ts`, `tests/core/eventBus.test.ts`

**Produces:** `class EventBus<E extends Record<string, unknown>> { on<K>(k, fn): () => void; once<K>(k, fn): void; emit<K>(k, payload: E[K]): void; clear(): void }`, `type GameEvents` (`checkRolled`, `resourceChanged`, `flagSet`, `companionJoined`, `companionLeft`).

- [ ] Tests: on/emit, unsubscribe, once fires once, a throwing listener does not stop others.
- [ ] Commit `feat(core): add typed event bus`.

### Task 5: Game state

**Files:** `src/core/state.ts`, `tests/core/state.test.ts`

**Produces:** `type RaceId`, `type Abilities` (str, dex, con, int, wis, cha), `abilityModifier(score: number): number` (floor((s-10)/2)), `type Resources` (supplies, galleons, morale, renown), `interface GameState { version; seed; rngState; player; party; resources; flags; factions; chapter; createdAt }`, `createNewGame(opts: { name: string; race: RaceId; seed?: number; now?: number }): GameState`, `changeResource(s, key, delta): GameState` (clamped ≥ 0, morale clamped −10..10).

- [ ] Tests: ability modifiers 1→−5, 10→0, 11→0, 20→+5; resources never negative; createNewGame is deterministic for a given seed/now.
- [ ] Commit `feat(core): add game state model`.

### Task 6: Save system

**Files:** `src/core/save.ts`, `tests/core/save.test.ts`

**Produces:** `interface KeyValueStorage { getItem; setItem; removeItem }`, `type SlotId = 'auto' | 1 | 2 | 3`, `class SaveSystem { constructor(storage, migrations?); save(slot, state): void; load(slot): { ok: true; state } | { ok: false; reason: 'empty' | 'corrupt' | 'future_version' }; list(): SlotInfo[]; delete(slot) }`.

- [ ] Tests: round-trip; Review Focus item 2; v0→v1 migration applied.
- [ ] Commit `feat(core): add versioned save system`.

### Task 7: Boot scene wiring + push

- [ ] `BootScene` shows title and a "d20" button that rolls via core and prints the result (smoke test of the core in the browser).
- [ ] Verify in the browser preview; `npm test` and `npm run build` pass. Commit `feat(scenes): wire core dice into boot scene`, push `main`.
