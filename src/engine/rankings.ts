import type { Club, LeagueRow, Player, TrophyRecord } from "../types";
import { playerCareerTotals } from "./playerStats";

export interface ClubRankingRow {
  pos: number;
  club: Club;
  points: number;
  trophies: number;
  score: number;
}

export interface PlayerRankingRow {
  pos: number;
  player: Player;
  club?: Club;
  score: number;
  statLabel: string;
  statValue: number;
}

export function computeClubRankings(
  clubs: Club[],
  leagueTable: LeagueRow[],
  trophyHistory: TrophyRecord[],
): ClubRankingRow[] {
  const trophyCounts = new Map<string, number>();
  for (const trophy of trophyHistory) {
    trophyCounts.set(trophy.clubId, (trophyCounts.get(trophy.clubId) || 0) + 1);
  }
  const tableMap = new Map(leagueTable.map((row) => [row.club, row]));

  return clubs
    .map((club) => {
      const row = tableMap.get(club.name);
      const points = row?.points || 0;
      const trophies = trophyCounts.get(club.id) || 0;
      const score =
        (3 - club.division) * 50 + points + trophies * 15 + club.level;
      return { club, points, trophies, score, pos: 0 };
    })
    .sort(
      (first, second) =>
        second.score - first.score || second.club.level - first.club.level,
    )
    .map((item, index) => ({ ...item, pos: index + 1 }));
}

export function computePlayerRankings(
  players: Player[],
  clubs: Club[],
  type: "goals" | "assists" | "cleanSheets",
  scope: "career" | "season" = "career",
): PlayerRankingRow[] {
  const clubById = new Map(clubs.map((club) => [club.id, club]));
  return [...players]
    .map((player) => {
      const totals = scope === "career" ? playerCareerTotals(player) : player;
      const val =
        type === "goals"
          ? totals.goals
          : type === "assists"
            ? totals.assists
            : totals.cleanSheets;
      const score = val * 10 + player.level;
      return {
        player,
        club: clubById.get(player.clubId),
        score,
        statLabel: `${scope === "career" ? "Career " : ""}${type === "goals" ? "Goals" : type === "assists" ? "Assists" : "Clean sheets"}`,
        statValue: val,
        pos: 0,
      };
    })
    .sort(
      (first, second) =>
        second.statValue - first.statValue || second.score - first.score,
    )
    .map((item, index) => ({ ...item, pos: index + 1 }));
}
