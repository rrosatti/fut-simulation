export interface Club {
  id: string;
  name: string;
  country: string;
  division: number;
  level: number;
  color: string;
  stadium: string;
  capacity: number;
  budget: number;
  short: string;
}

export interface CareerSave {
  id: string;
  name: string;
  manager: string;
  clubId: string;
  createdAt: string;
  season: string;
  matchHistory: MatchResult[];
  leagueTable: LeagueRow[];
}

export interface LeagueRow {
  pos: number;
  club: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  gd: number;
}

export type DashboardTab = 'Overview' | 'Squad' | 'Fixtures' | 'Finances';

export interface MatchResult {
  homeClub: string;
  awayClub: string;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  possession: [number, number];
}

export interface Fixture {
  id: string;
  matchday: number;
  leg: 1 | 2;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
}
