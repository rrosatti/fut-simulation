import { describe, expect, it } from "vitest";
import { ballonDorRanking, computeSeasonAwards } from "./awards";
import { getPlayerAccolades } from "./awards";
import type { SeasonAwards } from "../types";
import { createTestPlayer } from "../testing/factories";

describe("computeSeasonAwards", () => {
  it("picks the golden boot by goals with assists as the tie-break", () => {
    const players = [
      createTestPlayer("a", "home", "FW", 80, { goals: 10, assists: 2 }),
      createTestPlayer("b", "home", "FW", 90, { goals: 10, assists: 5 }),
      createTestPlayer("c", "away", "FW", 95, { goals: 9, assists: 20 }),
    ];
    const awards = computeSeasonAwards(players, "2025/26");
    expect(awards.season).toBe("2025/26");
    expect(awards.goldenBootPlayerId).toBe("b");
  });

  it("picks the golden glove by clean sheets with goals conceded as the tie-break", () => {
    const players = [
      createTestPlayer("gk-a", "home", "GK", 80, {
        cleanSheets: 8,
        goalsConceded: 12,
      }),
      createTestPlayer("gk-b", "away", "GK", 80, {
        cleanSheets: 8,
        goalsConceded: 5,
      }),
      createTestPlayer("gk-c", "away", "GK", 80, {
        cleanSheets: 5,
        goalsConceded: 0,
      }),
    ];
    expect(computeSeasonAwards(players, "2025/26").goldenGlovePlayerId).toBe(
      "gk-b",
    );
  });

  it("picks the player of the season by the weighted ranking", () => {
    const players = [
      createTestPlayer("fw", "home", "FW", 80, { goals: 10 }),
      createTestPlayer("wg", "home", "WG", 90, { goals: 2, assists: 20 }),
    ];
    expect(
      computeSeasonAwards(players, "2025/26").playerOfTheSeasonPlayerId,
    ).toBe("wg");
  });

  it("orders the Ballon d'Or by performance before player level", () => {
    const players = [
      createTestPlayer("low-level-scorer", "away", "FW", 60, { goals: 10 }),
      createTestPlayer("high-level-scorer", "home", "FW", 90, { goals: 5 }),
      createTestPlayer("mid-scorer", "home", "WG", 70, { goals: 8 }),
    ];
    expect(ballonDorRanking(players).map((player) => player.id)).toEqual([
      "low-level-scorer",
      "mid-scorer",
      "high-level-scorer",
    ]);
  });

  it("breaks equal Ballon d'Or scores on player level", () => {
    const players = [
      createTestPlayer("a", "away", "FW", 70, { goals: 4 }),
      createTestPlayer("b", "home", "FW", 85, { goals: 4 }),
    ];
    expect(ballonDorRanking(players)[0].id).toBe("b");
  });
});

describe("getPlayerAccolades", () => {
  it("collects every award a player won with its season", () => {
    const awards: SeasonAwards[] = [
      {
        season: "2025/26",
        goldenBootPlayerId: "p1",
        playerOfTheSeasonPlayerId: "p1",
      },
      {
        season: "2026/27",
        goldenGlovePlayerId: "p2",
        goldenBootPlayerId: "p3",
      },
    ];
    expect(getPlayerAccolades("p1", awards)).toEqual([
      "Golden Boot 2025/26",
      "Player of the Season 2025/26",
    ]);
    expect(getPlayerAccolades("p2", awards)).toEqual(["Golden Glove 2026/27"]);
    expect(getPlayerAccolades("p4", awards)).toEqual([]);
  });
});
