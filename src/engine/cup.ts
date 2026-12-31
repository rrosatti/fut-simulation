import { isCupMatchReady, propagateCupWinners } from "./cupSimulation";
import type { CareerSave, Club, CupMatch, CupRound } from "../types";

function countrySlug(country: string): string {
  return country.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

const pad = (n: number): string => String(n).padStart(2, "0");

export function createCupBracket(clubs: Club[], country?: string): CupMatch[] {
  const countries = [...new Set(clubs.map((club) => club.country))];
  const targetCountries = country
    ? countries.filter((c) => c === country)
    : countries;
  const matches: CupMatch[] = [];
  for (const c of targetCountries) {
    const countryClubs = clubs
      .filter((club) => club.country === c)
      .sort((first, second) => second.level - first.level)
      .slice(0, 32);
    const slug = countrySlug(c);
    for (let i = 0; i < 16; i++) {
      matches.push({
        id: `cup-${slug}-r32-${pad(i)}`,
        round: "Round of 32",
        country: c,
        homeClubId: countryClubs[i * 2]?.id,
        awayClubId: countryClubs[i * 2 + 1]?.id,
        status: "scheduled",
      });
    }
    for (let i = 0; i < 8; i++) {
      matches.push({
        id: `cup-${slug}-r16-${pad(i)}`,
        round: "Round of 16",
        country: c,
        status: "scheduled",
        homeLabel: "Winner R32",
        awayLabel: "Winner R32",
      });
    }
    for (let i = 0; i < 4; i++) {
      matches.push({
        id: `cup-${slug}-qf-${pad(i)}`,
        round: "Quarter-final",
        country: c,
        status: "scheduled",
        homeLabel: "Winner R16",
        awayLabel: "Winner R16",
      });
    }
    for (let i = 0; i < 2; i++) {
      matches.push({
        id: `cup-${slug}-sf-${pad(i)}`,
        round: "Semi-final",
        country: c,
        status: "scheduled",
        homeLabel: "Winner QF",
        awayLabel: "Winner QF",
      });
    }
    matches.push({
      id: `cup-${slug}-final`,
      round: "Final",
      country: c,
      status: "scheduled",
      homeLabel: "Winner SF 1",
      awayLabel: "Winner SF 2",
    });
  }
  return matches;
}

export function reconcileCupState(
  save: Pick<CareerSave, "cupMatches" | "pendingCupRound"> & {
    clubLevels?: CareerSave["clubLevels"];
    clubDivisions?: CareerSave["clubDivisions"];
  },
  baseClubs: Club[],
): { cupMatches: CupMatch[]; pendingCupRound?: CupRound } {
  const world = baseClubs.map((club) => ({
    ...club,
    division: save.clubDivisions?.[club.id] ?? club.division,
    level: save.clubLevels?.[club.id] ?? club.level,
  }));
  const matches =
    Array.isArray(save.cupMatches) && save.cupMatches.length > 0
      ? propagateCupWinners(save.cupMatches)
      : createCupBracket(world);
  const pending = save.pendingCupRound;
  const ready = pending
    ? matches.some(
        (match) =>
          match.round === pending && isCupMatchReady(match, world),
      )
    : false;
  return {
    cupMatches: matches,
    pendingCupRound: ready ? pending : undefined,
  };
}
