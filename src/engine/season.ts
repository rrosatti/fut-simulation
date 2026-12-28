import { applyMatchToTable } from './leagueTable';
import { simulateMatch } from './matchSimulation';
import { generateLeagueFixtures } from './fixtureGenerator';
import { applyMatchDiscipline, applyMatchMorale, applyMatchPlayerStats } from './playerStats';
import { isTransferWindowOpen } from './transferWindow';
import type { CareerSave, Club, MatchResult } from '../types';

export interface AdvanceMatchdayResult {
  save: CareerSave;
  results: MatchResult[];
  seasonEnded?: boolean;
}

function nextSeasonLabel(season: string): string {
  const [start] = season.split('/').map(Number);
  return `${start + 1}/${String(start + 2).slice(-2)}`;
}

function processLoanReturns(players: CareerSave['players'], date: string): CareerSave['players'] {
  return players.map((player) => {
    if (!player.loanUntil || !player.loanedFromClubId || player.loanUntil > date) return player;
    return { ...player, clubId: player.loanedFromClubId, loanedFromClubId: undefined, loanUntil: undefined };
  });
}

function rollContractYears(players: CareerSave['players']): CareerSave['players'] {
  return players.map((player) => ({ ...player, contractYearsRemaining: Math.max(0, player.contractYearsRemaining - 1) }));
}

function applyTraining(save: CareerSave, players: CareerSave['players']): CareerSave['players'] {
  const conditionDelta = save.trainingIntensity === 'Recovery' ? 4 : save.trainingIntensity === 'Intensive' ? -2 : 1;
  return players.map((player) => {
    if (player.clubId !== save.clubId) return player;
    const levelUp = save.trainingIntensity === 'Intensive' && player.age < 25 && save.currentMatchday % 4 === 0;
    return { ...player, condition: Math.max(45, Math.min(100, player.condition + conditionDelta)), level: Math.min(99, player.level + (levelUp ? 1 : 0)), marketValue: levelUp ? Math.round(player.marketValue * 1.04 * 10) / 10 : player.marketValue };
  });
}

export function advanceMatchday(save: CareerSave, clubs: Club[]): AdvanceMatchdayResult {
  const fixtures = save.fixtures.filter((fixture) => fixture.matchday === save.currentMatchday && !fixture.played);
  if (fixtures.length === 0) {
    const resetTable = save.leagueTable.map((row, index) => ({ ...row, pos: index + 1, played: 0, won: 0, drawn: 0, lost: 0, points: 0, gd: 0 }));
    const nextYear = Number(save.currentDate.slice(0, 4)) + 1;
    const nextDate = `${nextYear}-08-16`;
    return { save: { ...save, season: nextSeasonLabel(save.season), currentMatchday: 1, currentDate: nextDate, transferWindow: isTransferWindowOpen(nextDate) ? 'open' : 'closed', leagueTable: resetTable, fixtures: generateLeagueFixtures(clubs), players: processLoanReturns(rollContractYears(save.players), nextDate) }, results: [], seasonEnded: true };
  }

  const results = fixtures.map((fixture): MatchResult => {
    const home = clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture.awayClubId)!;
    const matchPlayers = save.startingXI.length ? save.players.filter((player) => player.clubId !== save.clubId || save.startingXI.includes(player.id)) : save.players;
    return { ...simulateMatch(home, away, matchPlayers, home.id === save.clubId ? save.tacticalStyle : 'Balanced', away.id === save.clubId ? save.tacticalStyle : 'Balanced'), matchday: save.currentMatchday, competition: 'League' };
  });
  const leagueTable = results.reduce((table, result) => applyMatchToTable(table, result), save.leagueTable);
  const playedFixtures = save.fixtures.map((fixture) => {
    const result = results.find((candidate) => candidate.homeClub === clubs.find((club) => club.id === fixture.homeClubId)?.name && candidate.awayClub === clubs.find((club) => club.id === fixture.awayClubId)?.name);
    return result ? { ...fixture, played: true, result } : fixture;
  });
  const activeClubIds = new Set(fixtures.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
  const players = save.players.map((player) => {
    const condition = activeClubIds.has(player.clubId) ? Math.max(55, player.condition - 5) : Math.min(100, player.condition + 2);
    if (player.injured) return { ...player, condition, injuryWeeks: Math.max(0, player.injuryWeeks - 1), injured: player.injuryWeeks > 1 };
    const picksUpInjury = condition < 65 && Math.random() < 0.12;
    return { ...player, condition, injured: picksUpInjury, injuryWeeks: picksUpInjury ? 1 + Math.floor(Math.random() * 3) : 0 };
  });
  const playerStats = applyTraining(save, applyMatchMorale(applyMatchDiscipline(applyMatchPlayerStats(players, results, clubs), results, clubs).map((player) => ({ ...player, suspensionWeeks: Math.max(0, player.suspensionWeeks - 1) })), results, clubs));
  const date = new Date(`${save.currentDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7);
  const nextDate = date.toISOString().slice(0, 10);

  return {
    save: { ...save, currentMatchday: save.currentMatchday + 1, currentDate: nextDate, transferWindow: isTransferWindowOpen(nextDate) ? 'open' : 'closed', leagueTable, fixtures: playedFixtures, players: processLoanReturns(playerStats, nextDate), matchHistory: [...save.matchHistory, ...results] },
    results
  };
}
