import type { Club, Player, Scout } from "../types";

export interface ScoutRecommendation {
  player: Player;
  scout: Scout;
  club?: Club;
}

export function clubLeague(club: Club): string {
  return `${club.country} · Division ${club.division}`;
}

export function scoutingLeagues(clubs: Club[]): string[] {
  return [...new Set(clubs.map(clubLeague))].sort((a, b) => {
    const divisionA = Number(a.split("Division ")[1] ?? 0);
    const divisionB = Number(b.split("Division ")[1] ?? 0);
    return divisionA - divisionB || a.localeCompare(b);
  });
}

export function scoutReach(level: Scout["level"]): number {
  return 42 + level * 10;
}

export function normalizeScoutLeague(
  assignedLeague: string,
  clubs: Club[],
): string {
  const leagues = scoutingLeagues(clubs);
  if (leagues.includes(assignedLeague)) return assignedLeague;
  return (
    leagues.find((league) => league.startsWith(`${assignedLeague} ·`)) ||
    leagues[0] ||
    assignedLeague
  );
}

export function scoutRecommendations(
  scouts: Scout[],
  players: Player[],
  clubs: Club[],
  currentClub: Club,
  ignoredPlayerIds: string[],
): ScoutRecommendation[] {
  const clubById = new Map(clubs.map((club) => [club.id, club]));
  const minimumLevel = currentClub.level - 15;
  return scouts.flatMap((scout) => {
    const league = normalizeScoutLeague(scout.assignedLeague, clubs);
    const reach = scoutReach(scout.level);
    return players
      .filter((player) => {
        const club = clubById.get(player.clubId);
        if (
          !club ||
          club.id === currentClub.id ||
          ignoredPlayerIds.includes(player.id)
        )
          return false;
        if (clubLeague(club) !== league) return false;
        return player.level <= reach && player.level >= minimumLevel;
      })
      .sort(
        (a, b) =>
          b.level - a.level ||
          a.marketValue - b.marketValue ||
          a.name.localeCompare(b.name),
      )
      .slice(0, Math.max(2, scout.level))
      .map((player) => ({ player, scout, club: clubById.get(player.clubId) }));
  });
}
