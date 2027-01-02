import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedLeagueTable } from "../data/league";
import { createTestPlayer } from "../testing/factories";
import { computeClubRankings, computePlayerRankings } from "./rankings";

describe("rankings engine", () => {
  it("computes club power rankings based on division, points, trophies, and level", () => {
    const trophyHistory = [
      {
        season: "2025/26",
        competition: "League" as const,
        clubId: clubs[1].id,
      },
    ];
    const table = seedLeagueTable.map((row, index) =>
      index === 1 ? { ...row, points: 30 } : row,
    );
    const rankings = computeClubRankings(clubs, table, trophyHistory);

    expect(rankings[0].club.id).toBe(clubs[1].id);
    expect(rankings[0].trophies).toBe(1);
    expect(rankings[0].points).toBe(30);
  });

  it("computes player leaderboards for goals, assists, and clean sheets", () => {
    const players = [
      createTestPlayer("p1", clubs[0].id, "FW", 80, { goals: 15, assists: 3 }),
      createTestPlayer("p2", clubs[0].id, "WG", 78, { goals: 5, assists: 12 }),
      createTestPlayer("p3", clubs[0].id, "GK", 75, { cleanSheets: 10 }),
    ];

    const topScorers = computePlayerRankings(players, clubs, "goals");
    expect(topScorers[0].player.id).toBe("p1");
    expect(topScorers[0].statValue).toBe(15);

    const topAssisters = computePlayerRankings(players, clubs, "assists");
    expect(topAssisters[0].player.id).toBe("p2");
    expect(topAssisters[0].statValue).toBe(12);

    const topCleanSheets = computePlayerRankings(players, clubs, "cleanSheets");
    expect(topCleanSheets[0].player.id).toBe("p3");
    expect(topCleanSheets[0].statValue).toBe(10);
  });

  it("ranks individual leaderboards by career totals including past seasons", () => {
    const veteran = createTestPlayer("veteran", clubs[0].id, "FW", 78, {
      goals: 2,
      assists: 1,
      seasonHistory: [
        {
          season: "2024/25",
          clubId: clubs[0].id,
          appearances: 30,
          minutesPlayed: 2700,
          goals: 20,
          assists: 5,
          cleanSheets: 0,
          goalsConceded: 0,
        },
      ],
    });
    const current = createTestPlayer("current", clubs[0].id, "FW", 82, {
      goals: 15,
      assists: 0,
    });
    const career = computePlayerRankings([veteran, current], clubs, "goals");
    expect(career[0].player.id).toBe("veteran");
    expect(career[0].statValue).toBe(22);
    expect(career[0].statLabel).toBe("Career Goals");

    const season = computePlayerRankings(
      [veteran, current],
      clubs,
      "goals",
      "season",
    );
    expect(season[0].player.id).toBe("current");
    expect(season[0].statValue).toBe(15);
  });
});
