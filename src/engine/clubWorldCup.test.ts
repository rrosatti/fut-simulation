import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedLeagueTable } from "../data/league";
import { createClubWorldCup, simulateClubWorldCup } from "./clubWorldCup";
import type { Club, LeagueRow } from "../types";

describe("club world cup engine", () => {
  it("seeds the top two clubs per country into semi-finals and a final", () => {
    const table = seedLeagueTable.map((row, index) => ({
      ...row,
      points: 60 - index * 5 + (index === 2 ? 8 : 0),
    }));
    const matches = createClubWorldCup(table, clubs);

    // Qualify top 2 clubs per country by level (insertion order of countries)
    const byCountry: Record<string, Club[]> = {};
    for (const club of clubs) {
      (byCountry[club.country] ??= []).push(club);
    }
    const qualified = Object.values(byCountry).flatMap((countryClubs) =>
      [...countryClubs].sort((a, b) => b.level - a.level).slice(0, 2),
    );
    const [club1, club2, club3, club4] = qualified.map((club) => club.id);

    expect(matches).toHaveLength(3);
    expect(matches[0]).toMatchObject({
      id: "cwc-sf-1",
      round: "Semi-final",
      homeClubId: club1,
      awayClubId: club4,
    });
    expect(matches[1]).toMatchObject({
      id: "cwc-sf-2",
      round: "Semi-final",
      homeClubId: club2,
      awayClubId: club3,
    });
    expect(matches[2]).toMatchObject({
      id: "cwc-final",
      round: "Final",
      status: "scheduled",
      homeLabel: "SF1 Winner",
      awayLabel: "SF2 Winner",
    });
  });

  it("resolves both semi-finals and fills the final with their winners", () => {
    const matches = createClubWorldCup(seedLeagueTable, clubs);
    const { matches: played, winnerClubId } = simulateClubWorldCup(
      matches,
      clubs,
      () => ({ homeGoals: 2, awayGoals: 1 }),
    );

    const sf1 = played.find((match) => match.id === "cwc-sf-1")!;
    const sf2 = played.find((match) => match.id === "cwc-sf-2")!;
    const final = played.find((match) => match.id === "cwc-final")!;

    expect(sf1.winnerClubId).toBe(sf1.homeClubId);
    expect(sf2.winnerClubId).toBe(sf2.homeClubId);
    expect(final.homeClubId).toBe(sf1.winnerClubId);
    expect(final.awayClubId).toBe(sf2.winnerClubId);
    expect(final.homeLabel).toBeUndefined();
    expect(final.winnerClubId).toBe(final.homeClubId);
    expect(winnerClubId).toBe(final.homeClubId);
    expect(played.every((match) => match.status === "played")).toBe(true);
  });

  it("uses club level to decide matches when no custom play function is given", () => {
    const matches = createClubWorldCup(seedLeagueTable, clubs);
    const { winnerClubId } = simulateClubWorldCup(matches, clubs);
    const strongest = [...clubs].sort((a, b) => b.level - a.level)[0];

    expect(winnerClubId).toBe(strongest.id);
  });
});

describe("multi-country club world cup qualification", () => {
  it("qualifies 2 clubs per country when multiple countries exist", () => {
    const mockClubs: Club[] = [
      {
        id: "eng1",
        name: "England A",
        country: "England",
        division: 1,
        level: 85,
        color: "#fff",
        stadium: "A",
        capacity: 50000,
        budget: 100,
        short: "EA",
      },
      {
        id: "eng2",
        name: "England B",
        country: "England",
        division: 1,
        level: 80,
        color: "#fff",
        stadium: "B",
        capacity: 40000,
        budget: 80,
        short: "EB",
      },
      {
        id: "eng3",
        name: "England C",
        country: "England",
        division: 1,
        level: 75,
        color: "#fff",
        stadium: "C",
        capacity: 30000,
        budget: 60,
        short: "EC",
      },
      {
        id: "esp1",
        name: "Spain A",
        country: "Spain",
        division: 1,
        level: 82,
        color: "#fff",
        stadium: "A",
        capacity: 50000,
        budget: 90,
        short: "SA",
      },
      {
        id: "esp2",
        name: "Spain B",
        country: "Spain",
        division: 1,
        level: 78,
        color: "#fff",
        stadium: "B",
        capacity: 40000,
        budget: 70,
        short: "SB",
      },
      {
        id: "esp3",
        name: "Spain C",
        country: "Spain",
        division: 1,
        level: 70,
        color: "#fff",
        stadium: "C",
        capacity: 30000,
        budget: 50,
        short: "SC",
      },
    ];
    const mockTable: LeagueRow[] = [
      {
        pos: 1,
        club: "England A",
        clubId: "eng1",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 90,
        gd: 50,
        gf: 80,
      },
      {
        pos: 2,
        club: "Spain A",
        clubId: "esp1",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 85,
        gd: 45,
        gf: 75,
      },
      {
        pos: 3,
        club: "England B",
        clubId: "eng2",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 80,
        gd: 40,
        gf: 70,
      },
      {
        pos: 4,
        club: "Spain B",
        clubId: "esp2",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 75,
        gd: 35,
        gf: 65,
      },
      {
        pos: 5,
        club: "England C",
        clubId: "eng3",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 70,
        gd: 30,
        gf: 60,
      },
      {
        pos: 6,
        club: "Spain C",
        clubId: "esp3",
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        points: 65,
        gd: 25,
        gf: 55,
      },
    ];
    const matches = createClubWorldCup(mockTable, mockClubs);
    // Should have 3 matches (2 SF + final) with 4 qualified clubs
    expect(matches).toHaveLength(3);
    expect(matches[0].round).toBe("Semi-final");
    expect(matches[1].round).toBe("Semi-final");
    expect(matches[2].round).toBe("Final");
    // Qualified clubs should be top 2 from each country (England A, England B, Spain A, Spain B)
    const qualified = matches
      .slice(0, 2)
      .flatMap((m) => [m.homeClubId, m.awayClubId])
      .filter(Boolean);
    expect(qualified).toContain("eng1");
    expect(qualified).toContain("eng2");
    expect(qualified).toContain("esp1");
    expect(qualified).toContain("esp2");
  });
});
