import { isCupMatchReady, propagateCupWinners } from "./cupSimulation";
import type { CareerSave, Club, CupMatch, CupRound } from "../types";

export function createCupBracket(clubs: Club[]): CupMatch[] {
  const ranked = [...clubs].sort((first, second) => second.level - first.level);
  const seeded = ranked.slice(0, 2);
  const challengers = ranked.slice(2);
  const quarterFinals: CupMatch[] = [];
  for (let index = 0; index + 1 < challengers.length; index += 2) {
    quarterFinals.push({
      id: `cup-qf-${index / 2 + 1}`,
      round: "Quarter-final",
      homeClubId: challengers[index].id,
      awayClubId: challengers[index + 1].id,
      status: "scheduled",
    });
  }
  return [
    ...quarterFinals,
    {
      id: "cup-sf-1",
      round: "Semi-final",
      homeClubId: seeded[0]?.id,
      awayLabel: "Winner QF 2",
      status: "scheduled",
    },
    {
      id: "cup-sf-2",
      round: "Semi-final",
      homeClubId: seeded[1]?.id,
      awayLabel: "Winner QF 1",
      status: "scheduled",
    },
    {
      id: "cup-final",
      round: "Final",
      homeLabel: "Winner SF 1",
      awayLabel: "Winner SF 2",
      status: "scheduled",
    },
  ];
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
