# M1 Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 15-minute playable slice. The player picks a race (Human Wizard or Goblin) and a name, plays that race's short origin chapter with d20 checks shown on the 3D die, and fights one grid battle.

**Architecture:** Ink stories are compiled at build time by a Vite plugin (`inkjs/full`). `StoryRunner` turns Ink output into a list of *beats* (text, roll, battle). The Phaser scenes play those beats one by one and wait for the dice and battle animations. Combat rules live in pure TypeScript in `src/combat/` and `BattleScene` only draws them.

**Tech Stack:** M0 stack + three.js 0.187 (dice). Ink language with choice tags.

**Spec:** `docs/ARCHITECTURE.md` (sections 4.2–4.6, 4.8)

## Global Constraints

- English is the default and only fully written story locale. Turkish UI strings exist; a Turkish story falls back to English until it is translated.
- Dice results always come from the core `Rng`; the 3D die only displays them.
- Ink contract:
  - `check(skill, dc)` returns `2` crit success, `1` success, `0` failure, `-1` crit failure.
  - `# battle:<id>` on a line pauses the story until the battle ends. The result is written to the Ink variable `battle_result` as `"won"` or `"lost"`.
  - Choice tag `#check:<skill>:<dc>` shows the odds badge on that choice.
  - Line tag `#bg:<id>` changes the backdrop. `Name: text` lines render with a speaker label.
- Only 2 of the 6 races are playable. The other 4 are shown as locked ("Coming later").

## Review Focus

- A check choice whose skill id is unknown → throws in dev at story load (validated), never silently 0.
- The player clicks a choice or the screen again while the dice are animating → input is ignored until the beat finishes.
- A battle where every unit on one side is down at the same moment → the battle ends exactly once with the correct result.
- Movement onto an occupied or out-of-bounds tile → rejected by the rules, not the scene.
- Reloading mid-story → resumes from the saved Ink state with the same RNG state (no reroll).

---

### Task 1: UI kit
`src/ui/kit/{Panel,Button,DialogueBox,ChoiceList,DicePanel}.ts`, theme tokens from `src/ui/theme.ts`. `DicePanel.show(check, label): Promise<void>` dims the scene, rolls the 3D die above a result banner, and waits for a click. Commit `feat(ui): add themed UI kit`.

### Task 2: Skills
`src/core/skills.ts` → `SKILLS: Record<SkillId, AbilityId>`, `skillModifier(c: Character, skill: SkillId): number` (ability mod + proficiency if proficient). Tests for both. Commit.

### Task 3: Ink pipeline + StoryRunner
- `vite-plugin-ink.ts`: `.ink` imports compile to JSON. A compile error fails the build and shows the file and line.
- `src/narrative/StoryRunner.ts`: `new StoryRunner(json, ctx)` where `ctx: { state: GameState; rng: Rng }`.
  - `next(): Beat[]`, where `Beat = {kind:'text';speaker?;text;tags} | {kind:'roll';skill;check:SkillCheckResult} | {kind:'battle';id}`.
  - `choices(): ChoiceView[]`, where `ChoiceView = {index;text;check?:{skill;dc;chance}}`.
  - `choose(i)`, `resumeAfterBattle(result)`, `saveState(): string`, `loadState(json)`.
- Tests use a small fixture `.ink` file. Commit.

### Task 4: Races + scenes
- `content/races/*.json` + `src/content/races.ts` (typed loader).
- Scenes: `TitleScene`, `RaceSelectScene` (6 cards, 2 playable, name input), `StoryScene`.
- Autosave at the start of every chapter. Commit per scene.

### Task 5: Combat core + BattleScene
- `src/combat/{grid,units,rules,ai,battle}.ts`. Sides alternate turns; each side's units act in order, with a move of up to `move` tiles and one action. Attack = d20 + bonus vs AC.
- AI moves toward the nearest enemy and attacks if it can.
- `BattleScene` draws an 8×6 grid, unit tokens and HP bars, and shows attack rolls on the 3D die.
- Encounter data comes from `content/encounters/*.json`. Rules are tested. Commit.

### Task 6: Content
Write `content/story/en/main.ink`: Human and Goblin origins (3 checks each), with both paths meeting at one battle. Run the copy through the humanizer skill. Commit.

### Task 7: Verify
Play both races in the browser, start to battle end. `npm test` and `npm run build` must pass. Push.
