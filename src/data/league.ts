import type { LeagueRow } from "../types";
import { clubs } from "./clubs";

export function getSeedLeagueTable(country = "England"): LeagueRow[] {
  const countryClubs = clubs.filter((club) => club.country === country);
  return countryClubs.map(
    (club, index): LeagueRow => ({
      pos: index + 1,
      club: club.name,
      clubId: club.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      points: 0,
      gd: 0,
      gf: 0,
    }),
  );
}

export const seedLeagueTable: LeagueRow[] = getSeedLeagueTable("England");
