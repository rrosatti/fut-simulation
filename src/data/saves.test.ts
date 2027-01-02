import { afterEach, describe, expect, it, vi } from "vitest";
import { clubs } from "./clubs";
import { createCareer, listSaves, normalizeCareerSave } from "./saves";
import { seedPlayers } from "./players";
import { getSeedLeagueTable, seedLeagueTable } from "./league";
import { createCupBracket } from "../engine/cup";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import { seedCoaches } from "./coaches";
import { seedScouts } from "./scouts";

const createStorage = (): Storage => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    get length() {
      return values.size;
    },
  };
};

describe("career saves", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("migrates missing scouting ignores and preserves existing ignores", () => {
    const storage = createStorage();
    vi.stubGlobal("localStorage", storage);
    storage.setItem(
      "fut-simulator-saves",
      JSON.stringify([
        {
          id: "legacy-save",
          name: "Legacy",
          manager: "Legacy Manager",
          clubId: clubs[0].id,
          createdAt: "2025-08-01T00:00:00.000Z",
        },
        {
          id: "current-save",
          name: "Current",
          manager: "Current Manager",
          clubId: clubs[1].id,
          createdAt: "2025-08-01T00:00:00.000Z",
          ignoredScoutTargetIds: ["target-1"],
        },
      ]),
    );

    const saves = listSaves();

    expect(saves[0].ignoredScoutTargetIds).toEqual([]);
    expect(saves[1].ignoredScoutTargetIds).toEqual(["target-1"]);
  });

  it("creates new careers with an empty scouting ignore list", () => {
    const save = createCareer({
      name: "Test career",
      manager: "Test manager",
      clubId: clubs[0].id,
      leagueTable: seedLeagueTable,
      cupMatches: createCupBracket(clubs),
      economy: {
        budget: clubs[0].budget,
        stadiumCapacity: clubs[0].capacity,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
      scouts: seedScouts,
      coach: seedCoaches[0],
      fixtures: generateLeagueFixtures(clubs),
      players: seedPlayers,
    });

    expect(save.ignoredScoutTargetIds).toEqual([]);
  });

  it("rebuilds missing cup brackets and clears stale pending rounds", () => {
    const save = normalizeCareerSave({
      id: "broken-cup",
      name: "Broken cup",
      manager: "Tester",
      clubId: clubs[0].id,
      cupMatches: [],
      pendingCupRound: "Final",
    });

    expect(save.cupMatches.length).toBeGreaterThan(0);
    expect(save.pendingCupRound).toBeUndefined();
  });

  it("propagates played cup winners and preserves a valid pending round", () => {
    const bracket = createCupBracket(clubs).map((match) =>
      match.round === "Round of 32"
        ? {
            ...match,
            status: "played" as const,
            homeGoals: 2,
            awayGoals: 0,
            winnerClubId: match.homeClubId,
          }
        : match,
    );
    const save = normalizeCareerSave({
      id: "in-progress-cup",
      name: "In progress",
      manager: "Tester",
      clubId: clubs[0].id,
      cupMatches: bracket,
      pendingCupRound: "Round of 16",
    });

    expect(save.pendingCupRound).toBe("Round of 16");
    const engR16First = save.cupMatches.find(
      (match) => match.id === "cup-england-r16-00",
    );
    expect(engR16First?.awayClubId).toBe(bracket[1].homeClubId);
    expect(engR16First?.awayLabel).toBeUndefined();
  });

  it("rebuilds the league table for the managed club's country", () => {
    const brazilClub = clubs.find((club) => club.country === "Brazil")!;
    const save = normalizeCareerSave({
      id: "wrong-country-table",
      name: "Wrong table",
      manager: "Tester",
      clubId: brazilClub.id,
      leagueTable: seedLeagueTable,
    });

    expect(save.leagueTable).toEqual(getSeedLeagueTable("Brazil"));
    expect(save.leagueTable.some((row) => row.club === brazilClub.name)).toBe(
      true,
    );
  });
});
