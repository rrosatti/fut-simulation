import type { Club, CupMatch } from "../types";

export function createCupBracket(clubs: Club[]): CupMatch[] {
  const ranked = [...clubs].sort((first, second) => second.level - first.level);
  const seeded = ranked.slice(0, 2);
  const challengers = ranked.slice(2);
  const quarterFinals: CupMatch[] = [];
  for (let index = 0; index < challengers.length; index += 2) {
    quarterFinals.push({
      id: `cup-qf-${index / 2 + 1}`,
      round: "Quarter-final",
      homeClubId: challengers[index]?.id,
      awayClubId: challengers[index + 1]?.id,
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
