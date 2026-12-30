import type { LeagueRow } from "../types";

const clubOrder = [
  "Northbridge FC",
  "Lakeside Athletic",
  "Redmont United",
  "Oakvale Rovers",
  "Harbor Town",
  "Verdant City",
];

export const seedLeagueTable: LeagueRow[] = clubOrder.map(
  (club, index): LeagueRow => ({
    pos: index + 1,
    club,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    points: 0,
    gd: 0,
    gf: 0,
  }),
);
