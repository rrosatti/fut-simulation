import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedLeagueTable } from "../data/league";
import { createClubWorldCup, simulateClubWorldCup } from "./clubWorldCup";

describe("club world cup engine", () => {
  it("seeds the top four league finishers into semi-finals and a final", () => {
    const table = seedLeagueTable.map((row, index) => ({
      ...row,
      points: 60 - index * 5 + (index === 2 ? 8 : 0),
    }));
    const matches = createClubWorldCup(table, clubs);

    const clubByName = (name: string) => clubs.find((club) => club.name === name)!;
    const ranked = [...table].sort((a, b) => b.points - a.points);
    const expected = ranked.slice(0, 4).map((row) => clubByName(row.club).id);

    expect(matches).toHaveLength(3);
    expect(matches[0]).toMatchObject({
      id: "cwc-sf-1",
      round: "Semi-final",
      homeClubId: expected[0],
      awayClubId: expected[3],
    });
    expect(matches[1]).toMatchObject({
      id: "cwc-sf-2",
      round: "Semi-final",
      homeClubId: expected[1],
      awayClubId: expected[2],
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
