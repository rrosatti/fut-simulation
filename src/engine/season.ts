import { applyMatchToTable } from './leagueTable';
import { simulateMatch } from './matchSimulation';
import { generateLeagueFixtures } from './fixtureGenerator';
import { createCupBracket } from './cup';
import { applyMatchDiscipline, applyMatchMorale, applyMatchPlayerStats } from './playerStats';
import { isTransferWindowOpen } from './transferWindow';
import { createYouthAcademy } from './youth';
import { computeSeasonAwards } from './awards';
import { AI_FORMATION, EffectiveXIMap, resolveEffectiveXI } from './formations';
import { applyTransactions, FinanceEntry } from './finance';
import type { CareerSave, Club, MatchResult, SeasonSummary } from '../types';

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

export function resetPlayersForNewSeason(players: CareerSave['players'], season: string): CareerSave['players'] {
  return players.map((player) => ({
    ...player,
    seasonHistory: [...(player.seasonHistory || []), {
      season,
      clubId: player.clubId,
      appearances: player.appearances || 0,
      minutesPlayed: player.minutesPlayed || 0,
      goals: player.goals,
      assists: player.assists,
      cleanSheets: player.cleanSheets || 0,
      goalsConceded: player.goalsConceded || 0
    }],
    age: player.age + 1,
    goals: 0,
    assists: 0,
    appearances: 0,
    minutesPlayed: 0,
    cleanSheets: 0,
    goalsConceded: 0,
    yellowCards: 0,
    redCards: 0,
    suspensionWeeks: 0,
    injured: false,
    injuryWeeks: 0,
    condition: 100,
    morale: 75
  }));
}

function applyTraining(save: CareerSave, players: CareerSave['players']): CareerSave['players'] {
  const conditionDelta = save.trainingIntensity === 'Recovery' ? 4 : save.trainingIntensity === 'Intensive' ? -2 : 1;
  return players.map((player) => {
    if (player.clubId !== save.clubId) return player;
    const levelUp = save.trainingIntensity === 'Intensive' && player.age < 25 && save.currentMatchday % 4 === 0;
    return { ...player, condition: Math.max(45, Math.min(100, player.condition + conditionDelta)), level: Math.min(99, player.level + (levelUp ? 1 : 0)), marketValue: levelUp ? Math.round(player.marketValue * 1.04 * 10) / 10 : player.marketValue };
  });
}

function resolveSeason(save: CareerSave, clubs: Club[]): { divisions: Record<string, number>; summary: SeasonSummary } {
  const ranked = [...save.leagueTable].sort((first, second) => second.points - first.points || second.gd - first.gd);
  const divisionOne = clubs.filter((club) => (save.clubDivisions[club.id] || club.division) === 1).map((club) => club.name);
  const divisionTwo = clubs.filter((club) => (save.clubDivisions[club.id] || club.division) === 2).map((club) => club.name);
  const relegationCandidates = ranked.filter((row) => divisionOne.includes(row.club));
  const relegatedClub = relegationCandidates[relegationCandidates.length - 1]?.club;
  const promotedClub = ranked.find((row) => divisionTwo.includes(row.club))?.club;
  const divisions = { ...save.clubDivisions };
  const relegatedId = clubs.find((club) => club.name === relegatedClub)?.id;
  const promotedId = clubs.find((club) => club.name === promotedClub)?.id;
  if (relegatedId) divisions[relegatedId] = 2;
  if (promotedId) divisions[promotedId] = 1;
  const managedRow = ranked.find((row) => row.club === clubs.find((club) => club.id === save.clubId)?.name) || save.leagueTable[0];
  return { divisions, summary: { season: save.season, champion: ranked[0]?.club || 'Unknown', promoted: promotedClub ? [promotedClub] : [], relegated: relegatedClub ? [relegatedClub] : [], managedClubPosition: managedRow?.pos || 0, managedClubPoints: managedRow?.points || 0 } };
}

export function advanceMatchday(save: CareerSave, clubs: Club[]): AdvanceMatchdayResult {
  const fixtures = save.fixtures.filter((fixture) => fixture.matchday === save.currentMatchday && !fixture.played);
  if (fixtures.length === 0) {
    const resetTable = save.leagueTable.map((row, index) => ({ ...row, pos: index + 1, played: 0, won: 0, drawn: 0, lost: 0, points: 0, gd: 0 }));
    const nextYear = Number(save.currentDate.slice(0, 4)) + 1;
    const nextDate = `${nextYear}-08-16`;
    const resolution = resolveSeason(save, clubs);
    const managedClub = clubs.find((club) => club.id === save.clubId) || clubs[0];
    const awards = computeSeasonAwards(save.players, save.season);
    return { save: { ...save, season: nextSeasonLabel(save.season), currentMatchday: 1, currentDate: nextDate, transferWindow: isTransferWindowOpen(nextDate) ? 'open' : 'closed', clubDivisions: resolution.divisions, lastSeasonSummary: resolution.summary, leagueTable: resetTable, cupMatches: createCupBracket(clubs), fixtures: generateLeagueFixtures(clubs), players: processLoanReturns(rollContractYears(resetPlayersForNewSeason(save.players, save.season)), nextDate), seasonAwards: [...(save.seasonAwards || []), awards], youthAcademy: [...save.youthAcademy, ...createYouthAcademy(managedClub, nextDate)] }, results: [], seasonEnded: true };
  }

  const activeClubIds = new Set(fixtures.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
  const effectiveXIs: EffectiveXIMap = {};
  activeClubIds.forEach((clubId) => {
    const isManagedClub = clubId === save.clubId;
    effectiveXIs[clubId] = resolveEffectiveXI(save.players, clubId, isManagedClub ? save.formation : AI_FORMATION, isManagedClub ? save.startingXI : undefined);
  });
  const matchPlayers = save.players.filter((player) => Object.values(effectiveXIs).some((startingXI) => startingXI.includes(player.id)));

  const results = fixtures.map((fixture): MatchResult => {
    const home = clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture.awayClubId)!;
    return { ...simulateMatch(home, away, matchPlayers, home.id === save.clubId ? save.tacticalStyle : 'Balanced', away.id === save.clubId ? save.tacticalStyle : 'Balanced'), matchday: save.currentMatchday, competition: 'League' };
  });
  const leagueTable = results.reduce((table, result) => applyMatchToTable(table, result), save.leagueTable);
  const playedFixtures = save.fixtures.map((fixture) => {
    const result = results.find((candidate) => candidate.homeClub === clubs.find((club) => club.id === fixture.homeClubId)?.name && candidate.awayClub === clubs.find((club) => club.id === fixture.awayClubId)?.name);
    return result ? { ...fixture, played: true, result } : fixture;
  });
  const players = save.players.map((player) => {
    const condition = activeClubIds.has(player.clubId) ? Math.max(55, player.condition - 5) : Math.min(100, player.condition + 2);
    if (player.injured) return { ...player, condition, injuryWeeks: Math.max(0, player.injuryWeeks - 1), injured: player.injuryWeeks > 1 };
    const picksUpInjury = condition < 65 && Math.random() < 0.12;
    return { ...player, condition, injured: picksUpInjury, injuryWeeks: picksUpInjury ? 1 + Math.floor(Math.random() * 3) : 0 };
  });
    const playerStats = applyTraining(save, applyMatchMorale(applyMatchDiscipline(applyMatchPlayerStats(players, results, clubs, effectiveXIs), results, clubs).map((player) => ({ ...player, suspensionWeeks: Math.max(0, player.suspensionWeeks - 1) })), results, clubs));
  const date = new Date(`${save.currentDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7);
  const nextDate = date.toISOString().slice(0, 10);
  const managedResult = results.find((result) => result.homeClub === clubs.find((club) => club.id === save.clubId)?.name || result.awayClub === clubs.find((club) => club.id === save.clubId)?.name);
  const attendance = save.economy.stadiumCapacity * 0.78;
  const ticketIncome = attendance * save.economy.ticketPrice / 1000000;
  const advertisingIncome = save.economy.advertisingRevenue || 0.8;
  const wageCost = (save.players.filter((player) => player.clubId === save.clubId).reduce((total, player) => total + player.salary, 0) + save.coach.salary) / 52;
  const financeEntries: FinanceEntry[] = [
    ...(managedResult ? [{ description: 'Matchday ticket income', category: 'tickets' as const, amount: Math.round(ticketIncome * 100) / 100 }] : []),
    { description: 'Advertising and sponsorship income', category: 'advertising' as const, amount: Math.round(advertisingIncome * 100) / 100 },
    { description: 'Weekly player and coach wages', category: 'wages' as const, amount: -Math.round(wageCost * 100) / 100 }
  ];
  const finance = applyTransactions(save.transactions, save.economy.budget, save.season, save.currentDate, financeEntries);
  const economy = { ...save.economy, budget: finance.balance };

  return {
    save: { ...save, currentMatchday: save.currentMatchday + 1, currentDate: nextDate, transferWindow: isTransferWindowOpen(nextDate) ? 'open' : 'closed', economy, transactions: finance.transactions, leagueTable, fixtures: playedFixtures, players: processLoanReturns(playerStats, nextDate), matchHistory: [...save.matchHistory, ...results] },
    results
  };
}
