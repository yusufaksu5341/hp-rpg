# Tech Research Notes (2026-11-27)

Versions pinned in M0 and the facts that shape later milestones.

| Package | Version | Notes |
|---|---|---|
| Node | 26.13 (Homebrew) | `brew install node` |
| typescript | 7.0.2 | Native (Go) compiler; `tsc --noEmit` used only for type-checking, Vite does the bundling. `moduleResolution: "bundler"`. |
| vite | 8.4.0 | `base: './'` so the `dist/` build works from any static host (GitHub Pages, itch.io). |
| vitest | 5.1.2 | Config lives inside `vite.config.ts` (`test` block). Core tests run in `node` env (no DOM needed). |
| phaser | 4.2.1 | Stable since 4.0.0 (2026-04). Scene/Game API matches Phaser 3 for what we use (`Scene`, `add.text`, `Scale.FIT`). The bundle is ~1.4 MB; split it with `manualChunks` in M5. |
| inkjs | 2.4.0 | `import { Story } from 'inkjs'` is the runtime only. `import { Compiler } from 'inkjs/full'` also compiles `.ink` source in the browser or in Node, so we don't need inklecate. |

## Ink integration (M1)

- `story.BindExternalFunction('skill_check', (skill: string, dc: number) => ..., false)`: the third argument `lookaheadSafe=false` is required because the function rolls dice, which is a side effect.
- Plan: at build time, a small Vite plugin compiles `content/story/*.ink` to JSON with `inkjs/full`, so the shipped bundle needs only the runtime.
- Tags (`# bg:...`) come from `story.currentTags` after each `Continue()`.
- Ink story state is serialised with `story.state.ToJson()` and stored next to `GameState` in the save file.

## Design rules adopted

- The core rules (`src/core`) are pure TypeScript: no Phaser, no `window`, no `Math.random`. All randomness goes through the seeded `Rng`, and its state is saved, so dice results stay the same when a save is reloaded.
- Natural 1 and natural 20 override modifiers, which means `successChance` is always between 5% and 95%.
