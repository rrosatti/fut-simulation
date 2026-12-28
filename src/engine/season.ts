import { generateLeagueFixtures } from './fixtureGenerator';
import { applyMatchToTable } from './leagueTable';
import { simulateMatch } from './matchSimulation';
import type { CareerSave, Club, MatchResult } from '../types';

export interface AdvanceMatchdayResult {
  save: CareerSave;
  results: MatchResult[];
}

export function advanceMatchday(save: CareerSave, clubs: Club[]): AdvanceMatchdayResult {
  const fixtures = generateLeagueFixtures(clubs).filter((fixture) => fixture.matchday === save.currentMatchday);
  if (fixtures.length === 0) return { save, results: [] };

  const results = fixtures.map((fixture): MatchResult => {
    const home = clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture.awayClubId)!;
    return { ...simulateMatch(home, away), matchday: save.currentMatchday, competition: 'League' };
  });
  const leagueTable = results.reduce((table, result) => applyMatchToTable(table, result), save.leagueTable);
  const date = new Date(`${save.currentDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7);

  return {
    save: { ...save, currentMatchday: save.currentMatchday + 1, currentDate: date.toISOString().slice(0, 10), leagueTable, matchHistory: [...save.matchHistory, ...results] },
    results
  };
}
