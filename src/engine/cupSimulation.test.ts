import { describe, expect, it } from "vitest";
import {
  cupAfterMatchday,
  findReadyCupRound,
  propagateCupWinners,
  settlePenaltyShootout,
  simulateCupRound,
} from "./cupSimulation";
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

describe("cup scheduling and winner propagation", () => {
  it("schedules the first ready round only once its minimum day is reached", () => {
    const bracket = createCupBracket(clubs);
    expect(cupAfterMatchday(bracket, 2, clubs)).toBeUndefined();
    expect(cupAfterMatchday(bracket, 3, clubs)).toBe("Quarter-final");
  });

  it("keeps placeholders intact when winners are missing and fills them when known", () => {
    const bracket = createCupBracket(clubs);
    expect(propagateCupWinners(bracket)).toEqual(bracket);

    const withQuarterFinalWinners = bracket.map((match) =>
      match.round === "Quarter-final"
        ? {
            ...match,
            status: "played" as const,
            homeGoals: 2,
            awayGoals: 0,
            winnerClubId: match.homeClubId,
          }
        : match,
    );
    const next = propagateCupWinners(withQuarterFinalWinners);
    expect(next.find((match) => match.id === "cup-sf-1")?.awayClubId).toBe(
      withQuarterFinalWinners[1].homeClubId,
    );
    expect(next.find((match) => match.id === "cup-sf-1")?.awayLabel).toBeUndefined();
    expect(findReadyCupRound(next, clubs)).toBe("Semi-final");
    expect(cupAfterMatchday(next, 5, clubs)).toBeUndefined();
    expect(cupAfterMatchday(next, 6, clubs)).toBe("Semi-final");
    expect(next.find((match) => match.id === "cup-final")?.homeLabel).toBe(
      "Winner SF 1",
    );
  });

  it("ignores a broken round instead of deadlocking later rounds", () => {
    const broken = createCupBracket(clubs)
      .map((match) =>
        match.round === "Quarter-final"
          ? {
              ...match,
              status: "played" as const,
              homeGoals: 1,
              awayGoals: 0,
              winnerClubId: match.homeClubId,
            }
          : match,
      )
      .map((match) =>
        match.id === "cup-sf-1" ? { ...match, awayClubId: undefined } : match,
      );
    expect(findReadyCupRound(broken, clubs)).toBeUndefined();
    expect(cupAfterMatchday(broken, 9, clubs)).toBeUndefined();
    expect(simulateCupRound(broken, clubs)).toBe(broken);

    const repaired = propagateCupWinners(broken);
    expect(findReadyCupRound(repaired, clubs)).toBe("Semi-final");
    expect(cupAfterMatchday(repaired, 9, clubs)).toBe("Semi-final");
  });

  it("uses an injected play callback and advances the bracket", () => {
    let bracket = createCupBracket(clubs);
    bracket = simulateCupRound(bracket, clubs, (home, _away, match) => {
      expect(match?.round).toBe("Quarter-final");
      expect(home).toBeDefined();
      return { homeGoals: 2, awayGoals: 0 };
    });
    expect(
      bracket
        .filter((match) => match.round === "Quarter-final")
        .every((match) => match.status === "played"),
    ).toBe(true);
    expect(findReadyCupRound(bracket, clubs)).toBe("Semi-final");
  });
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
