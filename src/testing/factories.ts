import type { Player, PlayerPosition } from "../types";

export function createTestPlayer(
  id: string,
  clubId: string,
  position: PlayerPosition,
  level: number,
  overrides: Partial<Player> = {},
): Player {
  return {
    id,
    name: id,
    clubId,
    position,
    age: 24,
    level,
    goals: 0,
    assists: 0,
    appearances: 0,
    minutesPlayed: 0,
    cleanSheets: 0,
    goalsConceded: 0,
    salary: 1,
    contractYearsRemaining: 2,
    marketValue: 10,
    injured: false,
    condition: 100,
    morale: 75,
    injuryWeeks: 0,
    yellowCards: 0,
    redCards: 0,
    suspensionWeeks: 0,
    superstar: false,
    seasonHistory: [],
    ...overrides,
  };
}
