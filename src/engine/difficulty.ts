import type { GameDifficulty, TransferStrictness } from "../types";

export function difficultyOpponentDelta(difficulty: GameDifficulty): number {
  switch (difficulty) {
    case "Casual":
      return -3;
    case "Normal":
      return 0;
    case "Hard":
      return 3;
    case "Legendary":
      return 6;
    default:
      return 0;
  }
}

export function transferStrictnessMultiplier(
  strictness: TransferStrictness,
): number {
  switch (strictness) {
    case "Lenient":
      return 0.9;
    case "Balanced":
      return 1;
    case "Strict":
      return 1.2;
    default:
      return 1;
  }
}
