import type { LeagueRow, MatchResult } from "../types";

export function compareLeagueRows(
  first: LeagueRow,
  second: LeagueRow,
): number {
  return (
    second.points - first.points ||
    second.gd - first.gd ||
    (second.gf ?? 0) - (first.gf ?? 0)
  );
}

export function applyMatchToTable(
  table: LeagueRow[],
  result: MatchResult,
): LeagueRow[] {
  const updated = table.map((row) => ({ ...row }));
  const home = updated.find(
    (row) =>
      (result.homeClubId && row.clubId === result.homeClubId) ||
      row.club === result.homeClub,
  );
  const away = updated.find(
    (row) =>
      (result.awayClubId && row.clubId === result.awayClubId) ||
      row.club === result.awayClub,
  );
  if (!home || !away) return table;

  home.played += 1;
  away.played += 1;
  home.gf = (home.gf ?? 0) + result.homeGoals;
  away.gf = (away.gf ?? 0) + result.awayGoals;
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
    .sort(compareLeagueRows)
    .map((row, index) => ({ ...row, pos: index + 1 }));
}
