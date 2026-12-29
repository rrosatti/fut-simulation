import { afterEach, describe, expect, it, vi } from "vitest";
import { clubs } from "./clubs";
import { createCareer, listSaves } from "./saves";
import { seedPlayers } from "./players";
import { seedLeagueTable } from "./league";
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
      },
      scouts: seedScouts,
      coach: seedCoaches[0],
      fixtures: generateLeagueFixtures(clubs),
      players: seedPlayers,
    });

    expect(save.ignoredScoutTargetIds).toEqual([]);
  });
});
