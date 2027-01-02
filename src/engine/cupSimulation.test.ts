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

const engClubs = clubs.filter((c) => c.country === "England");
const allCountries = [...new Set(clubs.map((c) => c.country))];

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
  let bracket = createCupBracket(clubs, "England");
  for (const round of [
    "Round of 32",
    "Round of 16",
    "Quarter-final",
    "Semi-final",
    "Final",
  ]) {
    bracket = simulateCupRound(bracket, engClubs);
    for (const match of bracket.filter(
      (entry) => entry.round === round && entry.country === "England",
    )) {
      expect(match.status).toBe("played");
      const homeWon =
        (match.homePenalties ?? match.homeGoals!) >
        (match.awayPenalties ?? match.awayGoals!);
      expect(match.winnerClubId).toBe(
        homeWon ? match.homeClubId : match.awayClubId,
      );
    }
  }
  expect(simulateCupRound(bracket, engClubs)).toBe(bracket);
});

describe("cup scheduling and winner propagation", () => {
  it("schedules the first ready round only once its minimum day is reached", () => {
    const bracket = createCupBracket(clubs, "England");
    expect(cupAfterMatchday(bracket, 5, engClubs)).toBeUndefined();
    expect(cupAfterMatchday(bracket, 6, engClubs)).toBe("Round of 32");
  });

  it("keeps placeholders intact when winners are missing and fills them when known", () => {
    const bracket = createCupBracket(clubs, "England");
    expect(propagateCupWinners(bracket)).toEqual(bracket);

    const withR32Winners = bracket.map((match) =>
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
    const next = propagateCupWinners(withR32Winners);
    const firstR16 = next.find(
      (match) => match.round === "Round of 16" && match.country === "England",
    );
    expect(firstR16?.awayClubId).toBe(withR32Winners[1].homeClubId);
    expect(firstR16?.awayLabel).toBeUndefined();
    expect(findReadyCupRound(next, engClubs)).toBe("Round of 16");
    expect(cupAfterMatchday(next, 11, engClubs)).toBeUndefined();
    expect(cupAfterMatchday(next, 12, engClubs)).toBe("Round of 16");
    const firstQF = next.find(
      (match) => match.round === "Quarter-final" && match.country === "England",
    );
    expect(firstQF?.homeLabel).toBe("Winner R16");
  });

  it("ignores a broken round instead of deadlocking later rounds", () => {
    const broken = createCupBracket(clubs, "England")
      .map((match) =>
        match.round === "Round of 32"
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
        match.id === "cup-england-r16-00"
          ? { ...match, awayClubId: undefined }
          : match,
      );
    expect(findReadyCupRound(broken, engClubs)).toBeUndefined();
    expect(cupAfterMatchday(broken, 11, engClubs)).toBeUndefined();
    expect(simulateCupRound(broken, engClubs)).toBe(broken);

    const repaired = propagateCupWinners(broken);
    expect(findReadyCupRound(repaired, engClubs)).toBe("Round of 16");
    expect(cupAfterMatchday(repaired, 12, engClubs)).toBe("Round of 16");
  });

  it("uses an injected play callback and advances the bracket", () => {
    let bracket = createCupBracket(clubs, "England");
    bracket = simulateCupRound(bracket, engClubs, (home, _away, match) => {
      expect(match?.round).toBe("Round of 32");
      expect(home).toBeDefined();
      return { homeGoals: 2, awayGoals: 0 };
    });
    expect(
      bracket
        .filter(
          (match) =>
            match.round === "Round of 32" && match.country === "England",
        )
        .every((match) => match.status === "played"),
    ).toBe(true);
    expect(findReadyCupRound(bracket, engClubs)).toBe("Round of 16");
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
