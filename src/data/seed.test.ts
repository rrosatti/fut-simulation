import { describe, expect, it } from "vitest";
import { seedLeagueTable } from "./league";
import { seedPlayers } from "./players";
import {
  FORMATION_REQUIREMENTS,
  FORMATION_SLOTS,
  POSITION_GROUPS_ORDER,
  autoPickStartingXI,
} from "../engine/formations";
import { clubs } from "./clubs";
import type { PositionGroup } from "../engine/formations";
import type { Formation } from "../types";

describe("fresh career seed data", () => {
  it("starts every club on zero points with no matches played", () => {
    expect(seedLeagueTable).toHaveLength(40);
    expect(
      seedLeagueTable.every(
        (row) =>
          row.played === 0 &&
          row.won === 0 &&
          row.drawn === 0 &&
          row.lost === 0 &&
          row.points === 0 &&
          row.gd === 0,
      ),
    ).toBe(true);
  });

  it("starts every player on zero season stats", () => {
    expect(
      seedPlayers.every(
        (player) =>
          player.goals === 0 &&
          player.assists === 0 &&
          player.appearances === 0 &&
          player.minutesPlayed === 0 &&
          player.cleanSheets === 0 &&
          player.goalsConceded === 0,
      ),
    ).toBe(true);
  });

  it("gives every club a deep squad with unique player records", () => {
    clubs.forEach((club) => {
      const squad = seedPlayers.filter((player) => player.clubId === club.id);
      expect(squad.length).toBeGreaterThanOrEqual(20);
      expect(squad.length).toBeLessThanOrEqual(25);
      expect(new Set(squad.map((player) => player.id)).size).toBe(squad.length);
      expect(new Set(squad.map((player) => player.name)).size).toBe(
        squad.length,
      );
    });
  });

  it("supports a valid starting XI in every formation for every club", () => {
    (Object.keys(FORMATION_REQUIREMENTS) as Formation[]).forEach(
      (formation) => {
        clubs.forEach((club) => {
          const startingXI = autoPickStartingXI(
            seedPlayers,
            club.id,
            formation,
          );
          const counts = { GK: 0, DEF: 0, MID: 0, ATT: 0 } as Record<
            PositionGroup,
            number
          >;
          startingXI.forEach((playerId, index) => {
            const line = FORMATION_SLOTS[formation][index]?.line;
            if (line) counts[line] += 1;
          });
          expect(startingXI).toHaveLength(11);
          POSITION_GROUPS_ORDER.forEach((group) =>
            expect(counts[group]).toBe(
              FORMATION_REQUIREMENTS[formation][group],
            ),
          );
        });
      },
    );
  });

  it("generates country-specific player names with unique names per squad", () => {
    const brazilClub = clubs.find((club) => club.country === "Brazil")!;
    const spanishClub = clubs.find((club) => club.country === "Spain")!;
    const brazilSquad = seedPlayers.filter(
      (player) => player.clubId === brazilClub.id,
    );
    const spanishSquad = seedPlayers.filter(
      (player) => player.clubId === spanishClub.id,
    );
    expect(brazilSquad.some((player) => player.name.includes("Silva"))).toBe(
      true,
    );
    expect(spanishSquad.some((player) => player.name.includes("Reyes"))).toBe(
      true,
    );
    expect(
      new Set(seedPlayers.map((player) => player.name)).size,
    ).toBeGreaterThan(40);
  });

  it("uses real club names for division 1 and division 2 in every country", () => {
    expect(clubs.find((club) => club.id === "eng-1-7")?.name).toBe("Chelsea");
    expect(clubs.find((club) => club.id === "esp-1-1")?.name).toBe(
      "Real Madrid",
    );
    expect(clubs.find((club) => club.id === "ita-1-1")?.name).toBe("Inter");
    expect(clubs.find((club) => club.id === "ger-1-1")?.name).toBe(
      "Bayern München",
    );
    expect(clubs.find((club) => club.id === "esp-2-1")?.name).toBe(
      "Deportivo La Coruña",
    );
    expect(clubs.find((club) => club.id === "por-1-1")?.name).toBe(
      "Sporting CP",
    );
    expect(clubs.find((club) => club.id === "por-2-1")?.name).toBe(
      "Paços de Ferreira",
    );
    expect(clubs.filter((club) => club.country === "Portugal")).toHaveLength(
      40,
    );
    expect(new Set(clubs.map((club) => club.name)).size).toBeGreaterThan(300);
  });
});
