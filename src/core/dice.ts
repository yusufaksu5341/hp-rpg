import type { Rng } from './rng';

export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export type CheckOutcome = 'critical_success' | 'success' | 'failure' | 'critical_failure';

export interface D20Roll {
  kept: number;
  rolls: number[];
}

export interface NotationRoll {
  total: number;
  rolls: number[];
  modifier: number;
}

export interface SkillCheckResult {
  /** The kept natural d20 face. */
  natural: number;
  /** Every d20 face rolled (two under advantage/disadvantage). */
  rolls: number[];
  total: number;
  dc: number;
  outcome: CheckOutcome;
}

/** DC ladder from the design doc. */
export const DC = {
  veryEasy: 5,
  easy: 10,
  medium: 15,
  hard: 20,
  veryHard: 25,
} as const;

const MAX_DICE = 100;

export class DiceNotationError extends Error {
  constructor(notation: string) {
    super(`Invalid dice notation: ${JSON.stringify(notation)}`);
    this.name = 'DiceNotationError';
  }
}

export function rollDie(rng: Rng, sides: number): number {
  if (!Number.isInteger(sides) || sides < 1) {
    throw new RangeError(`Invalid die size: ${sides}`);
  }
  return rng.int(1, sides);
}

export function rollD20(rng: Rng, mode: RollMode = 'normal'): D20Roll {
  const first = rollDie(rng, 20);
  if (mode === 'normal') return { kept: first, rolls: [first] };
  const second = rollDie(rng, 20);
  const kept = mode === 'advantage' ? Math.max(first, second) : Math.min(first, second);
  return { kept, rolls: [first, second] };
}

const NOTATION = /^(\d*)d(\d+)(?:([+-])(\d+))?$/;

/** Roll dice written as `NdM`, `NdM+K`, `NdM-K` or `dM`. */
export function rollNotation(rng: Rng, notation: string): NotationRoll {
  const match = NOTATION.exec(notation.replace(/\s+/g, '').toLowerCase());
  if (!match) throw new DiceNotationError(notation);
  const [, countStr, sidesStr, sign, modStr] = match;
  const count = countStr ? Number(countStr) : 1;
  const sides = Number(sidesStr);
  if (count < 1 || count > MAX_DICE || sides < 1) throw new DiceNotationError(notation);
  const modifier = modStr ? Number(modStr) * (sign === '-' ? -1 : 1) : 0;
  const rolls = Array.from({ length: count }, () => rollDie(rng, sides));
  const total = rolls.reduce((sum, r) => sum + r, 0) + modifier;
  return { total, rolls, modifier };
}

function outcomeFor(natural: number, total: number, dc: number): CheckOutcome {
  if (natural === 20) return 'critical_success';
  if (natural === 1) return 'critical_failure';
  return total >= dc ? 'success' : 'failure';
}

export function isSuccess(outcome: CheckOutcome): boolean {
  return outcome === 'success' || outcome === 'critical_success';
}

export function skillCheck(
  rng: Rng,
  opts: { modifier: number; dc: number; mode?: RollMode },
): SkillCheckResult {
  const { kept, rolls } = rollD20(rng, opts.mode ?? 'normal');
  const total = kept + opts.modifier;
  return { natural: kept, rolls, total, dc: opts.dc, outcome: outcomeFor(kept, total, opts.dc) };
}

/** Exact probability (0..1) that a check succeeds, for showing odds before rolling. */
export function successChance(modifier: number, dc: number, mode: RollMode = 'normal'): number {
  let wins = 0;
  for (let face = 1; face <= 20; face++) {
    if (isSuccess(outcomeFor(face, face + modifier, dc))) wins++;
  }
  const p = wins / 20;
  if (mode === 'advantage') return 1 - (1 - p) ** 2;
  if (mode === 'disadvantage') return p ** 2;
  return p;
}
