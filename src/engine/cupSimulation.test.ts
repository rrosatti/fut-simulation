import { describe, expect, it } from "vitest";
import { settlePenaltyShootout, simulateCupRound } from "./cupSimulation";
import { createCupBracket } from "./cup";
import { clubs } from "../data/clubs";
import type { Club, CupMatch } from "../types";

const home: Club = {
  id: "home",
  name: "Home FC",
  country: "England",
  division: 1,
  level: 70,
  color: "#111111",
  stadium: "Home Park",
  capacity: 10000,
  budget: 10,
  short: "HOM",
};
const away: Club = {
  id: "away",
  name: "Away FC",
  country: "England",
  division: 1,
  level: 60,
  color: "#222222",
  stadium: "Away Park",
  capacity: 10000,
  budget: 10,
  short: "AWA",
};

it("advances every winner through the final exactly once", () => {
  let bracket = createCupBracket(clubs);
  for (const round of ["Quarter-final", "Semi-final", "Final"]) {
    bracket = simulateCupRound(bracket, clubs);
    for (const match of bracket.filter((entry) => entry.round === round)) {
      expect(match.status).toBe("played");
      const homeWon =
        (match.homePenalties ?? match.homeGoals!) >
        (match.awayPenalties ?? match.awayGoals!);
      expect(match.winnerClubId).toBe(
        homeWon ? match.homeClubId : match.awayClubId,
      );
    }
  }
  expect(simulateCupRound(bracket, clubs)).toBe(bracket);
});

describe("settlePenaltyShootout", () => {
  it("leaves a match decided in normal time unchanged", () => {
    const match: CupMatch = {
      id: "match",
      round: "Final",
      homeClubId: home.id,
      awayClubId: away.id,
      status: "played",
      homeGoals: 2,
      awayGoals: 1,
    };
    expect(settlePenaltyShootout(match, home, away)).toBe(match);
  });

  it("produces a valid shootout winner for a drawn match", () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const match: CupMatch = {
        id: "match",
        round: "Final",
        homeClubId: home.id,
        awayClubId: away.id,
        status: "played",
        homeGoals: 1,
        awayGoals: 1,
      };
      const settled = settlePenaltyShootout(match, home, away);
      const winnerScore = Math.max(
        settled.homePenalties || 0,
        settled.awayPenalties || 0,
      );
      const loserScore = Math.min(
        settled.homePenalties || 0,
        settled.awayPenalties || 0,
      );
      expect(winnerScore).toBeGreaterThanOrEqual(3);
      expect(winnerScore).toBeLessThanOrEqual(5);
      expect(loserScore).toBeGreaterThanOrEqual(1);
      expect(loserScore).toBeLessThan(winnerScore);
      expect([home.id, away.id]).toContain(settled.winnerClubId);
    }
  });
});
