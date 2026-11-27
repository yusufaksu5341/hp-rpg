import { DiceRoller3D } from './DiceRoller3D';

let instance: DiceRoller3D | undefined;

/** Shared roller drawn over the #game container. */
export function diceRoller(): DiceRoller3D {
  instance ??= new DiceRoller3D(document.getElementById('game') ?? document.body);
  return instance;
}

export type { DiceRollRequest } from './DiceRoller3D';
