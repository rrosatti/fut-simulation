import type { LeagueRow, MatchResult } from "../types";

export function applyMatchToTable(
  table: LeagueRow[],
  result: MatchResult,
): LeagueRow[] {
  const updated = table.map((row) => ({ ...row }));
  const home = updated.find((row) => row.club === result.homeClub);
  const away = updated.find((row) => row.club === result.awayClub);
  if (!home || !away) return table;

  home.played += 1;
  away.played += 1;
  home.gd += result.homeGoals - result.awayGoals;
  away.gd += result.awayGoals - result.homeGoals;
  if (result.homeGoals > result.awayGoals) {
    home.won += 1;
    away.lost += 1;
    home.points += 3;
  } else if (result.homeGoals < result.awayGoals) {
    away.won += 1;
    home.lost += 1;
    away.points += 3;
  } else {
    home.drawn += 1;
    away.drawn += 1;
    home.points += 1;
    away.points += 1;
  }

  return updated
    .sort(
      (first, second) => second.points - first.points || second.gd - first.gd,
    )
    .map((row, index) => ({ ...row, pos: index + 1 }));
}
