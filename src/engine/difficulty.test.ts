import { describe, expect, it } from "vitest";
import {
  difficultyOpponentDelta,
  transferStrictnessMultiplier,
} from "./difficulty";

describe("difficulty engine", () => {
  it("returns correct opponent delta for difficulties", () => {
    expect(difficultyOpponentDelta("Casual")).toBe(-3);
    expect(difficultyOpponentDelta("Normal")).toBe(0);
    expect(difficultyOpponentDelta("Hard")).toBe(3);
    expect(difficultyOpponentDelta("Legendary")).toBe(6);
  });

  it("returns correct transfer strictness multiplier", () => {
    expect(transferStrictnessMultiplier("Lenient")).toBe(0.9);
    expect(transferStrictnessMultiplier("Balanced")).toBe(1);
    expect(transferStrictnessMultiplier("Strict")).toBe(1.2);
  });
});
