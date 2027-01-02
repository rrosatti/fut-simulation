import {
  cupAfterMatchday,
  isCupMatchReady,
  propagateCupWinners,
  simulateCupRound,
} from "./cupSimulation";
import { applyMatchToTable, compareLeagueRows } from "./leagueTable";
import { simulateMatch } from "./matchSimulation";
import { generateLeagueFixtures } from "./fixtureGenerator";
import { createCupBracket } from "./cup";
import {
  applyMatchCondition,
  applyMatchDiscipline,
  applyMatchMorale,
  applyMatchPlayerStats,
} from "./playerStats";
import { isTransferWindowOpen } from "./transferWindow";
import { createYouthAcademy, processYouthDismissals } from "./youth";
import { computeSeasonAwards } from "./awards";
import { selectRetiringPlayers, processRetirements } from "./retirements";
import { difficultyOpponentDelta } from "./difficulty";
import { createClubWorldCup, simulateClubWorldCup } from "./clubWorldCup";
import { isActiveOffer } from "./transfers";
import { expireCoachOffers } from "./transfers";

const PROMOTION_RELEGATION_COUNT = 4;

function expireWindowOffers(
  offers: CareerSave["offers"],
): CareerSave["offers"] {
  return offers.map((offer) =>
    isActiveOffer(offer) ? { ...offer, status: "expired" as const } : offer,
  );
}
import {
  AI_FORMATION,
  EffectiveXIMap,
  MatchLineupMap,
  rebuildStartingXI,
  resolveEffectiveXI,
} from "./formations";
import {
  applyMatchdayFinance,
  applyTransactions,
  type FinanceEntry,
} from "./finance";
import { createBoardObjectives, refreshBoard } from "./board";
import { createSeasonBriefing, createWindowBriefing } from "./briefings";
import { promoteYouthPlayer } from "./youth";
import { MAX_SQUAD_SIZE, squadCount } from "./transfers";
import type {
  CareerSave,
  Club,
  CupMatch,
  MatchResult,
  SeasonAwards,
  SeasonSummary,
  TrainingIntensity,
  TrophyRecord,
} from "../types";

export interface AdvanceMatchdayResult {
  save: CareerSave;
  results: MatchResult[];
  seasonEnded?: boolean;
}

function nextSeasonLabel(season: string): string {
  const [start] = season.split("/").map(Number);
  return `${start + 1}/${String(start + 2).slice(-2)}`;
}

function processLoanReturns(
  players: CareerSave["players"],
  date: string,
): CareerSave["players"] {
  return players.map((player) => {
    if (
      !player.loanUntil ||
      !player.loanedFromClubId ||
      player.loanUntil > date
    )
      return player;
    return {
      ...player,
      clubId: player.loanedFromClubId,
      loanedFromClubId: undefined,
      loanUntil: undefined,
    };
  });
}

function rollContractYears(
  players: CareerSave["players"],
): CareerSave["players"] {
  return players.map((player) => ({
    ...player,
    contractYearsRemaining: Math.max(0, player.contractYearsRemaining - 1),
  }));
}

function renewExpiringContracts(
  players: CareerSave["players"],
  managedClubId: string,
  budget: number,
): { players: CareerSave["players"]; financeEntries: FinanceEntry[] } {
  let remainingBudget = budget;
  const managedRenewalIds = new Set<string>();
  players
    .filter(
      (player) =>
        player.clubId === managedClubId && player.contractYearsRemaining <= 1,
    )
    .sort(
      (first, second) =>
        second.level - first.level || second.marketValue - first.marketValue,
    )
    .forEach((player) => {
      const signingBonus = Math.round(player.salary * 0.75 * 10) / 10;
      if (signingBonus > remainingBudget) return;
      remainingBudget = Math.round((remainingBudget - signingBonus) * 10) / 10;
      managedRenewalIds.add(player.id);
    });

  return {
    players: players.map((player) => {
      const shouldRenew =
        player.clubId === managedClubId
          ? managedRenewalIds.has(player.id)
          : player.contractYearsRemaining <= 1;
      if (!shouldRenew) return player;
      return {
        ...player,
        contractYearsRemaining: 3,
        salary: Math.round(player.salary * 1.1 * 10) / 10,
      };
    }),
    financeEntries: players
      .filter((player) => managedRenewalIds.has(player.id))
      .map((player) => ({
        description: `Automatic contract renewal: ${player.name}`,
        category: "renewal" as const,
        amount: -Math.round(player.salary * 0.75 * 10) / 10,
      })),
  };
}

function collectSeasonTrophies(
  save: CareerSave,
  clubs: Club[],
  champion: string,
): { trophies: TrophyRecord[]; cwcWinnerId?: string; cwcMatches: CupMatch[] } {
  const trophies: TrophyRecord[] = [];
  const leagueWinnerId = clubs.find((club) => club.name === champion)?.id;
  if (leagueWinnerId)
    trophies.push({
      season: save.season,
      competition: "League",
      clubId: leagueWinnerId,
    });

  const managedClub = clubs.find((club) => club.id === save.clubId);
  const managedCountry = managedClub?.country;
  const cupWinnerId = save.cupMatches.find(
    (match) =>
      match.round === "Final" &&
      match.status === "played" &&
      match.country === managedCountry,
  )?.winnerClubId;
  if (cupWinnerId)
    trophies.push({
      season: save.season,
      competition: "Domestic Cup",
      clubId: cupWinnerId,
    });

  const cwcMatches = createClubWorldCup(save.leagueTable, clubs);
  const simulatedCWC = simulateClubWorldCup(cwcMatches, clubs);
  const cwcWinnerId = simulatedCWC.winnerClubId;
  if (cwcWinnerId)
    trophies.push({
      season: save.season,
      competition: "Club World Cup",
      clubId: cwcWinnerId,
    });

  return { trophies, cwcWinnerId, cwcMatches: simulatedCWC.matches };
}

export function applyEndOfSeasonRecognition(
  players: CareerSave["players"],
  awards: SeasonAwards,
): CareerSave["players"] {
  const awardWinnerIds = new Set(
    [
      awards.goldenBootPlayerId,
      awards.goldenGlovePlayerId,
      awards.playerOfTheSeasonPlayerId,
    ].filter(Boolean) as string[],
  );
  return players.map((player) => {
    const awardWinner = awardWinnerIds.has(player.id);
    const contribution =
      player.position === "GK"
        ? (player.cleanSheets || 0) * 2
        : player.goals * 2 + player.assists;
    const decorated = awardWinner || (contribution >= 20 && player.age >= 24);
    const highPerformance =
      awardWinner ||
      (player.position === "GK"
        ? (player.cleanSheets || 0) >= 6
        : player.goals + player.assists >= 12);
    const lowPerformance =
      player.goals + player.assists < 3 && player.age >= 24 && !decorated;
    const marketValue = highPerformance
      ? Math.round(player.marketValue * 1.1 * 10) / 10
      : lowPerformance
        ? Math.round(player.marketValue * 0.95 * 10) / 10
        : player.marketValue;
    return decorated
      ? { ...player, superstar: true, marketValue }
      : { ...player, marketValue };
  });
}

export function resetPlayersForNewSeason(
  players: CareerSave["players"],
  season: string,
): CareerSave["players"] {
  return players.map((player) => ({
    ...player,
    seasonHistory: [
      ...(player.seasonHistory || []),
      {
        season,
        clubId: player.clubId,
        appearances: player.appearances || 0,
        minutesPlayed: player.minutesPlayed || 0,
        goals: player.goals,
        assists: player.assists,
        cleanSheets: player.cleanSheets || 0,
        goalsConceded: player.goalsConceded || 0,
      },
    ],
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
    morale: 75,
  }));
}

export function applyTraining(
  save: CareerSave,
  players: CareerSave["players"],
): CareerSave["players"] {
  const conditionDelta =
    save.trainingIntensity === "Recovery"
      ? 4
      : save.trainingIntensity === "Intensive"
        ? -2
        : 1;
  const growthTick = save.currentMatchday % 4 === 0;
  const slowTick = save.currentMatchday % 8 === 0;
  return players.map((player) => {
    if (player.clubId !== save.clubId)
      return growthTick
        ? { ...player, ...development(player, "Balanced", slowTick) }
        : player;
    const developmentChanges = growthTick
      ? development(player, save.trainingIntensity, slowTick)
      : {};
    return {
      ...player,
      condition: Math.max(45, Math.min(100, player.condition + conditionDelta)),
      ...developmentChanges,
    };
  });
}

function development(
  player: CareerSave["players"][number],
  intensity: TrainingIntensity,
  slowTick: boolean,
): Partial<CareerSave["players"][number]> {
  let levelDelta = 0;
  if (player.age <= 23)
    levelDelta = intensity === "Intensive" || slowTick ? 1 : 0;
  else if (player.age <= 27)
    levelDelta = intensity === "Intensive" && slowTick ? 1 : 0;
  else if (player.age >= 33) levelDelta = -1;
  else if (player.age >= 30 && slowTick) levelDelta = -1;
  if (levelDelta === 0) return {};
  const level = Math.max(40, Math.min(99, player.level + levelDelta));
  return {
    level,
    marketValue:
      Math.round(
        player.marketValue * (levelDelta > 0 ? 1.04 : 0.96) * 10,
      ) / 10,
  };
}

function resolveSeason(
  save: CareerSave,
  clubs: Club[],
): {
  divisions: Record<string, number>;
  clubLevels: Record<string, number>;
  summary: SeasonSummary;
} {
  const ranked = [...save.leagueTable].sort(compareLeagueRows);
  const currentLevels =
    save.clubLevels ||
    Object.fromEntries(clubs.map((club) => [club.id, club.level]));
  const expectedRanking = [...clubs]
    .sort((first, second) => currentLevels[second.id] - currentLevels[first.id])
    .map((club) => club.id);
  const clubLevels = Object.fromEntries(
    clubs.map((club) => {
      const expectedRank = expectedRanking.indexOf(club.id) + 1;
      const actualRank = ranked.findIndex((row) => row.club === club.name) + 1;
      const performanceDelta =
        expectedRank > actualRank ? 1 : expectedRank < actualRank ? -1 : 0;
      const completedObjectives =
        club.id === save.clubId
          ? save.boardObjectives.filter((objective) => objective.completed)
              .length
          : 0;
      const objectiveDelta =
        club.id === save.clubId
          ? completedObjectives >= 2
            ? 1
            : completedObjectives === 0
              ? -1
              : 0
          : 0;
      return [
        club.id,
        Math.max(
          40,
          Math.min(
            99,
            currentLevels[club.id] + performanceDelta + objectiveDelta,
          ),
        ),
      ];
    }),
  );
  const divisionOne = clubs
    .filter((club) => (save.clubDivisions[club.id] || club.division) === 1)
    .map((club) => club.name);
  const divisionTwo = clubs
    .filter((club) => (save.clubDivisions[club.id] || club.division) === 2)
    .map((club) => club.name);
  const rankedDiv1 = ranked.filter((row) => divisionOne.includes(row.club));
  const rankedDiv2 = ranked.filter((row) => divisionTwo.includes(row.club));
  const relegationCandidates = rankedDiv1;
  const relegatedClubs = relegationCandidates
    .slice(-PROMOTION_RELEGATION_COUNT)
    .map((row) => row.club);
  const promotedClubs = rankedDiv2
    .slice(0, PROMOTION_RELEGATION_COUNT)
    .map((row) => row.club);
  const relegatedClub = relegatedClubs[relegatedClubs.length - 1];
  const promotedClub = promotedClubs[0];
  const divisions = { ...save.clubDivisions };
  const relegatedId = clubs.find((club) => club.name === relegatedClub)?.id;
  const promotedId = clubs.find((club) => club.name === promotedClub)?.id;
  if (relegatedId) divisions[relegatedId] = 2;
  if (promotedId) divisions[promotedId] = 1;
  const managedRow =
    ranked.find(
      (row) => row.club === clubs.find((club) => club.id === save.clubId)?.name,
    ) || save.leagueTable[0];
  const champion = rankedDiv1[0];
  return {
    divisions,
    clubLevels,
    summary: {
      season: save.season,
      champion: champion?.club || "Unknown",
      promoted: promotedClubs,
      relegated: relegatedClubs,
      relegatedPosition: relegatedClub
        ? ranked.findIndex((row) => row.club === relegatedClub) + 1
        : undefined,
      promotedPosition: promotedClub
        ? ranked.findIndex((row) => row.club === promotedClub) + 1
        : undefined,
      managedClubPosition: ranked.indexOf(managedRow) + 1,
      managedClubPoints: managedRow?.points || 0,
    },
  };
}

export function advanceMatchday(
  save: CareerSave,
  clubs: Club[],
  manualResult?: MatchResult,
): AdvanceMatchdayResult {
  const cup = save.pendingCupRound;
  const cupMatches = propagateCupWinners(save.cupMatches || []);
  const effectiveSave: CareerSave = { ...save, cupMatches };
  const fixtures = cup
    ? cupMatches.flatMap((match) =>
        match.round === cup && isCupMatchReady(match, clubs)
          ? [
              {
                id: match.id,
                homeClubId: match.homeClubId!,
                awayClubId: match.awayClubId!,
              },
            ]
          : [],
      )
    : save.fixtures.filter(
        (fixture) =>
          fixture.matchday === save.currentMatchday && !fixture.played,
      );
  if (fixtures.length === 0 && cup) {
    return advanceMatchday(
      { ...effectiveSave, pendingCupRound: undefined },
      clubs,
      manualResult,
    );
  }
  if (fixtures.length === 0) {
    const resetTable = save.leagueTable.map((row, index) => ({
      ...row,
      pos: index + 1,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      points: 0,
      gd: 0,
      gf: 0,
    }));
    const nextYear = Number(save.currentDate.slice(0, 4)) + 1;
    const nextDate = `${nextYear}-08-16`;
    const managedClub =
      clubs.find((club) => club.id === save.clubId) || clubs[0];
    const evaluatedSave = refreshBoard(effectiveSave, managedClub);
    const resolution = resolveSeason(evaluatedSave, clubs);
    const awards = computeSeasonAwards(save.players, save.season);
    const { trophies, cwcWinnerId, cwcMatches } = collectSeasonTrophies(
      evaluatedSave,
      clubs,
      resolution.summary.champion,
    );
    const nextManagedLevel =
      resolution.clubLevels[managedClub.id] || managedClub.level;
    resolution.summary = {
      ...resolution.summary,
      levelBefore: save.clubLevels[save.clubId] ?? managedClub.level,
      levelAfter: nextManagedLevel,
      objectivesMet: evaluatedSave.boardObjectives.filter(
        (objective) => objective.completed,
      ).length,
      objectivesTotal: evaluatedSave.boardObjectives.length,
      youngsters: save.players
        .filter((player) => player.age <= 21 && player.appearances > 0)
        .sort(
          (first, second) =>
            second.level - first.level ||
            second.minutesPlayed - first.minutesPlayed,
        )
        .slice(0, 3)
        .map((player) => {
          const team = clubs.find((club) => club.id === player.clubId);
          return `${player.name} · ${team?.name ?? player.clubId} · Age ${player.age} · ${player.position} · Level ${player.level}`;
        }),
    };
    const pos = resolution.summary.managedClubPosition;
    const leaguePrize =
      pos === 1
        ? 25
        : pos === 2
          ? 18
          : pos === 3
            ? 12
            : pos === 4
              ? 8
              : pos === 5
                ? 5
                : pos === 6
                  ? 3
                  : 1;
    const wonCup = trophies.some(
      (t) => t.competition === "Domestic Cup" && t.clubId === save.clubId,
    );
    const cupPrize = wonCup ? 15 : 0;
    const wonCWC = cwcWinnerId === save.clubId;
    const cwcPrize = wonCWC ? 20 : 0;
    const objectiveRewardSum = evaluatedSave.boardObjectives
      .filter((obj) => obj.completed)
      .reduce((sum, obj) => sum + obj.reward, 0);

    const rewardEntries: FinanceEntry[] = [
      {
        description: `League finish reward (Position ${pos})`,
        category: "other" as const,
        amount: leaguePrize,
      },
      ...(cupPrize > 0
        ? [
            {
              description: "Domestic Cup winner prize money",
              category: "other" as const,
              amount: cupPrize,
            },
          ]
        : []),
      ...(cwcPrize > 0
        ? [
            {
              description: "Club World Cup winner prize money",
              category: "other" as const,
              amount: cwcPrize,
            },
          ]
        : []),
      ...(objectiveRewardSum > 0
        ? [
            {
              description: "Board objective completion bonuses",
              category: "other" as const,
              amount: objectiveRewardSum,
            },
          ]
        : []),
    ];

    const renewals = renewExpiringContracts(
      resetPlayersForNewSeason(
        applyEndOfSeasonRecognition(save.players, awards),
        save.season,
      ),
      save.clubId,
      save.economy.budget,
    );
    const renewalFinance = applyTransactions(
      save.transactions,
      save.economy.budget,
      save.season,
      nextDate,
      [...rewardEntries, ...renewals.financeEntries],
    );
    const finalPlayers = processLoanReturns(
      rollContractYears(
        processRetirements(renewals.players, save.retiringPlayerIds),
      ),
      nextDate,
    );
    const retainedAcademy = processYouthDismissals(save.youthAcademy, nextDate);
    const squadRoom =
      MAX_SQUAD_SIZE - squadCount(finalPlayers, save.clubId);
    const promotionCount = Math.min(
      retainedAcademy.length,
      squadRoom,
      2 + Math.floor(Math.random() * 2),
    );
    const promotedYouthPlayers = retainedAcademy
      .sort((first, second) => second.potential - first.potential)
      .slice(0, promotionCount)
      .map((youth) => promoteYouthPlayer(youth, save.clubId));
    const finalPlayersWithPromoted = [...finalPlayers, ...promotedYouthPlayers];
    const startingXI = rebuildStartingXI(
      finalPlayersWithPromoted,
      save.clubId,
      save.formation,
      save.startingXI,
    );
    const remainingAcademy = retainedAcademy.filter(
      (youth) => !promotedYouthPlayers.some((player) => player.id === youth.id),
    );
    resolution.summary.promotedYouth = promotedYouthPlayers.map(
      (player) =>
        `${player.name} · ${player.position} · Age ${player.age} · Level ${player.level}`,
    );
    const seasonBriefing = createSeasonBriefing(
      save,
      managedClub!,
      clubs,
    );
    const nextSeasonClubs = clubs.map((club) => ({
      ...club,
      division: resolution.divisions[club.id] ?? club.division,
      level: resolution.clubLevels[club.id] ?? club.level,
    }));
    return {
      save: {
        ...evaluatedSave,
        season: nextSeasonLabel(save.season),
        pendingCupRound: undefined,
        currentMatchday: 1,
        currentDate: nextDate,
        transferWindow: isTransferWindowOpen(nextDate) ? "open" : "closed",
        clubDivisions: resolution.divisions,
        clubLevels: resolution.clubLevels,
        lastSeasonSummary: resolution.summary,
        briefings: [
          ...(evaluatedSave.briefings || []),
          seasonBriefing,
        ],
        trophyHistory: [...(evaluatedSave.trophyHistory || []), ...trophies],
        offers: expireWindowOffers(evaluatedSave.offers),
        leagueTable: resetTable,
        cupMatches: createCupBracket(nextSeasonClubs),
        clubWorldCupMatches: cwcMatches,
        fixtures: (() => {
          const allFixtures = generateLeagueFixtures(nextSeasonClubs);
          return allFixtures;
        })(),
        economy: {
          ...save.economy,
          sponsors: [],
          budget: renewalFinance.balance,
        },
        transactions: renewalFinance.transactions,
        players: finalPlayersWithPromoted,
        startingXI,
        retiringPlayerIds: selectRetiringPlayers(finalPlayers),
        seasonAwards: [...(save.seasonAwards || []), awards],
        boardObjectives: createBoardObjectives(nextManagedLevel),
        youthAcademy: [
          ...remainingAcademy,
          ...createYouthAcademy(managedClub, nextDate),
        ],
        coachOffers: expireCoachOffers(evaluatedSave),
      },
      results: [],
      seasonEnded: true,
    };
  }

  const activeClubIds = new Set(
    fixtures.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]),
  );
  const effectiveXIs: EffectiveXIMap = {};
  const matchLineups: MatchLineupMap = {};
  activeClubIds.forEach((clubId) => {
    const isManagedClub = clubId === save.clubId;
    const formation = isManagedClub ? save.formation : AI_FORMATION;
    effectiveXIs[clubId] = resolveEffectiveXI(
      save.players,
      clubId,
      formation,
      isManagedClub ? save.startingXI : undefined,
    );
    matchLineups[clubId] = { formation, playerIds: effectiveXIs[clubId] };
  });
  const matchPlayers = save.players.filter((player) =>
    Object.values(effectiveXIs).some((startingXI) =>
      startingXI.includes(player.id),
    ),
  );

  const manualFixture = manualResult
    ? fixtures.find((fixture) => {
        const home = clubs.find((club) => club.id === fixture.homeClubId)?.name;
        const away = clubs.find((club) => club.id === fixture.awayClubId)?.name;
        return home === manualResult.homeClub && away === manualResult.awayClub;
      })
    : undefined;
  if (manualResult && !manualFixture)
    throw new Error("The completed match is not part of the current matchday.");

  const managedCountry = clubs.find((club) => club.id === save.clubId)?.country;
  const results = fixtures.map((fixture): MatchResult => {
    const home = clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture.awayClubId)!;
    const isManagedCountry =
      home.country === managedCountry || away.country === managedCountry;
    if (manualFixture && manualResult && fixture.id === manualFixture.id) {
      return {
        ...manualResult,
        matchday: save.currentMatchday,
        competition: cup ? "Domestic Cup" : "League",
      };
    }
    const result = {
      ...simulateMatch(
        home,
        away,
        matchPlayers,
        home.id === save.clubId ? save.tacticalStyle : "Balanced",
        away.id === save.clubId ? save.tacticalStyle : "Balanced",
        matchLineups,
        save.clubId,
        difficultyOpponentDelta(save.difficulty || "Normal"),
        undefined,
        isManagedCountry,
      ),
      matchday: save.currentMatchday,
      competition: cup ? "Domestic Cup" : "League",
    };
    if (
      !isManagedCountry &&
      home.id !== save.clubId &&
      away.id !== save.clubId
    ) {
      result.events = [];
      result.substitutions = [];
      result.segments = [];
    }
    return result;
  });
  const resultByFixtureId = new Map(
    fixtures.map((fixture, index) => [fixture.id, results[index]]),
  );
  const updatedCupMatches = cup
    ? simulateCupRound(
        cupMatches,
        clubs,
        (home, away, match) =>
          (match && resultByFixtureId.get(match.id)) ||
          results.find(
            (result) =>
              result.homeClub === home.name && result.awayClub === away.name,
          )!,
      )
    : cupMatches;
  const pendingCupRound = cup
    ? undefined
    : cupAfterMatchday(updatedCupMatches, save.currentMatchday, clubs);
  const leagueTable = cup
    ? save.leagueTable
    : results.reduce(
        (table, result) => applyMatchToTable(table, result),
        save.leagueTable,
      );
  const playedFixtures = cup
    ? save.fixtures
    : save.fixtures.map((fixture) => {
        if (fixture.matchday !== save.currentMatchday) return fixture;
        const result = results.find(
          (candidate) =>
            candidate.homeClub ===
              clubs.find((club) => club.id === fixture.homeClubId)?.name &&
            candidate.awayClub ===
              clubs.find((club) => club.id === fixture.awayClubId)?.name,
        );
        return result ? { ...fixture, played: true, result } : fixture;
      });
  const conditionedPlayers = applyMatchCondition(
    save.players,
    results,
    clubs,
    effectiveXIs,
  );
  const servedSuspensions = conditionedPlayers.map((player) => ({
    ...player,
    suspensionWeeks: Math.max(
      0,
      player.suspensionWeeks - (activeClubIds.has(player.clubId) ? 1 : 0),
    ),
  }));
  const matchStats = applyMatchMorale(
    applyMatchDiscipline(
      applyMatchPlayerStats(servedSuspensions, results, clubs, effectiveXIs),
      results,
      clubs,
    ),
    results,
    clubs,
  );
  const playerStats = cup ? matchStats : applyTraining(save, matchStats);
  const date = new Date(`${save.currentDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (cup ? 3 : pendingCupRound ? 4 : 7));
  const nextDate = date.toISOString().slice(0, 10);
  const managedResult = results.find(
    (result) =>
      result.homeClub === clubs.find((club) => club.id === save.clubId)?.name ||
      result.awayClub === clubs.find((club) => club.id === save.clubId)?.name,
  );
  const finance = applyMatchdayFinance(
    save,
    cup
      ? managedResult?.homeClub ===
          clubs.find((club) => club.id === save.clubId)?.name
      : Boolean(managedResult),
    Boolean(cup),
  );
  const economy = finance.economy;

  const windowOpen = isTransferWindowOpen(nextDate);
  const windowChanged =
    save.transferWindow !== (windowOpen ? "open" : "closed");
  const windowBriefing = windowChanged && windowOpen
    ? createWindowBriefing(save, clubs)
    : undefined;

  return {
    save: {
      ...effectiveSave,
      cupMatches: updatedCupMatches,
      pendingCupRound,
      currentMatchday: save.currentMatchday + (pendingCupRound ? 0 : 1),
      currentDate: nextDate,
      transferWindow: windowOpen ? "open" : "closed",
      offers: windowOpen
        ? effectiveSave.offers
        : expireWindowOffers(effectiveSave.offers),
      economy,
      transactions: finance.transactions,
      leagueTable,
      fixtures: playedFixtures,
      players: processLoanReturns(playerStats, nextDate),
      matchHistory: [...save.matchHistory, ...results],
      briefings: [
        ...(effectiveSave.briefings || []),
        ...(windowBriefing ? [windowBriefing] : []),
      ],
    },
    results,
  };
}
