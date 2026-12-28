import type { LeagueRow } from '../types';

const seedRows: Array<[string, number, number, number, number, number, number]> = [
  ['Northbridge FC', 12, 9, 2, 1, 29, 27],
  ['Lakeside Athletic', 12, 8, 2, 2, 26, 19],
  ['Redmont United', 12, 6, 3, 3, 21, 12],
  ['Oakvale Rovers', 12, 5, 2, 5, 17, -1],
  ['Harbor Town', 12, 3, 2, 7, 11, -9],
  ['Verdant City', 12, 1, 1, 10, 4, -18]
];

export const seedLeagueTable: LeagueRow[] = seedRows.map(([club, played, won, drawn, lost, points, gd], pos): LeagueRow => ({
  pos: pos + 1,
  club,
  played,
  won,
  drawn,
  lost,
  points,
  gd
}));
