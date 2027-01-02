import { signSponsor, sponsorOffers } from "./finance";
import { describe, expect, it } from "vitest";
import {
  advanceMatchday,
  applyEndOfSeasonRecognition,
  applyTraining,
  resetPlayersForNewSeason,
} from "./season";
import { resolveEffectiveXI } from "./formations";
import { createCareer } from "../data/saves";
import { clubs } from "../data/clubs";
import { seedLeagueTable, getSeedLeagueTable } from "../data/league";
import { seedPlayers } from "../data/players";
import { seedCoaches } from "../data/coaches";
import { seedScouts } from "../data/scouts";
import { createCupBracket } from "./cup";
import { generateLeagueFixtures } from "./fixtureGenerator";

const createTestCareer = (clubId = clubs[0].id) =>
  createCareer({
    name: "Test career",
    manager: "Tester",
    clubId,
    leagueTable: getSeedLeagueTable(
      clubs.find((c) => c.id === clubId)?.country,
    ),
    cupMatches: createCupBracket(clubs),
    economy: {
      budget: 10,
      stadiumCapacity: 1000,
      ticketPrice: 32,
      advertisingRevenue: 0.8,
      loans: [],
    },
    scouts: seedScouts,
    coach: seedCoaches[0],
    fixtures: generateLeagueFixtures(clubs),
    players: seedPlayers,
  });

it(
  "plays three midweek rounds without advancing league standings or duplicating weekly wages",
  { timeout: 90000 },
  () => {
    const challenger = createCupBracket(clubs)[0].homeClubId!;
    let save = createTestCareer(challenger);
    const days: number[] = [];
    for (let turn = 0; turn < 25; turn += 1) {
      const match =
        save.pendingCupRound === "Round of 32"
          ? save.cupMatches.find(
              (m) =>
                m.round === save.pendingCupRound &&
                m.country === clubs[0].country,
            )
          : undefined;
      const manual = match && {
        homeClub: clubs.find((club) => club.id === match.homeClubId)!.name,
        awayClub: clubs.find((club) => club.id === match.awayClubId)!.name,
        homeGoals: 3,
        awayGoals: 0,
        homeShots: 6,
        awayShots: 1,
        possession: [55, 45] as [number, number],
      };
      const advanced = advanceMatchday(save, clubs, manual);
      if (save.pendingCupRound) {
        days.push(save.currentMatchday);
        expect(new Date(save.currentDate).getUTCDay()).toBe(3);
        expect(advanced.save.leagueTable).toEqual(save.leagueTable);
        expect(advanced.save.fixtures).toEqual(save.fixtures);
        expect(
          advanced.results.every(
            (result) => result.competition === "Domestic Cup",
          ),
        ).toBe(true);
        if (manual)
          expect(
            advanced.save.cupMatches.find(
              (m) =>
                m.round === save.pendingCupRound &&
                m.country === clubs[0].country,
            )?.winnerClubId,
          ).toBe(challenger);
      }
      save = advanced.save;
    }
    expect(days).toEqual([6, 12, 18]);
    expect(
      save.transactions.filter((entry) => entry.category === "wages"),
    ).toHaveLength(22);
    expect(save.leagueTable.every((row) => row.played === 22)).toBe(true);
  },
);

it("recovers from a stale pending cup round without rolling over the season", () => {
  const career = createTestCareer();
  const save = {
    ...career,
    currentMatchday: 6,
    pendingCupRound: "Final" as const,
    cupMatches: createCupBracket(clubs),
  };
  const advanced = advanceMatchday(save, clubs);

  expect(advanced.seasonEnded).toBeUndefined();
  expect(advanced.save.season).toBe(save.season);
  expect(advanced.save.pendingCupRound).toBe("Round of 32");
  expect(advanced.save.currentMatchday).toBe(6);
  expect(advanced.save.leagueTable.some((row) => row.played > 0)).toBe(true);
});

it(
  "pays saved sponsor contracts once per league day and clears them on rollover",
  { timeout: 180000 },
  () => {
    const career = createTestCareer();
    const offers = sponsorOffers(80);
    const economy = offers.reduce(signSponsor, career.economy);
    expect(signSponsor(economy, offers[0])).toBe(economy);
    let save = { ...career, economy };
    for (let turn = 0; turn < 60; turn += 1) {
      save = advanceMatchday(JSON.parse(JSON.stringify(save)), clubs).save;
    }
    expect(save.season).toBe("2026/27");
    expect(save.lastSeasonSummary).toMatchObject({
      season: career.season,
      levelBefore: career.clubLevels[career.clubId],
      levelAfter: save.clubLevels[career.clubId],
      objectivesTotal: career.boardObjectives.length,
    });
    expect(save.lastSeasonSummary?.youngsters).toHaveLength(3);
    expect(save.economy.sponsors).toEqual([]);
    for (const offer of offers) {
      const payments = save.transactions.filter((entry) =>
        entry.description.startsWith(offer.company),
      );
      expect(payments).toHaveLength(38);
      expect(payments.every((entry) => entry.amount === offer.payment)).toBe(
        true,
      );
    }
  },
);

describe("transfer window cleanup", () => {
  it("expires active proposals once the transfer window closes", () => {
    const career = createTestCareer();
    const save = {
      ...career,
      currentDate: "2025-09-28",
      offers: [
        {
          ...career.offers[0],
          id: "offer-1",
          playerId: career.players[0].id,
          fromClubId: career.clubId,
          toClubId: clubs[1].id,
          amount: 5,
          status: "pending" as const,
          createdAt: "2025-09-01T00:00:00.000Z",
          type: "transfer" as const,
          direction: "outgoing" as const,
        },
      ],
    };

    const advanced = advanceMatchday(save, clubs);

    expect(advanced.save.offers[0].status).toBe("expired");
  });

  it("keeps proposals active while the window stays open", () => {
    const career = createTestCareer();
    const save = {
      ...career,
      currentDate: "2025-08-16",
      offers: [
        {
          ...career.offers[0],
          id: "offer-2",
          playerId: career.players[0].id,
          fromClubId: career.clubId,
          toClubId: clubs[1].id,
          amount: 5,
          status: "pending" as const,
          createdAt: "2025-08-16T00:00:00.000Z",
          type: "transfer" as const,
          direction: "outgoing" as const,
        },
      ],
    };

    const advanced = advanceMatchday(save, clubs);

    expect(advanced.save.offers[0].status).toBe("pending");
  });
});

describe("player development", () => {
  it("grows young players with training intensity and ages veterans down", () => {
    const save = createTestCareer();
    const developed = applyTraining(
      {
        ...save,
        trainingIntensity: "Intensive",
        currentMatchday: 4,
      },
      save.players,
    );
    const young = developed.find(
      (player) => player.clubId === save.clubId && player.age <= 23,
    )!;
    const seedYoung = save.players.find((player) => player.id === young.id)!;
    expect(young.level).toBe(seedYoung.level + 1);
    expect(young.marketValue).toBeCloseTo(seedYoung.marketValue * 1.04, 1);

    const balanced = applyTraining(
      { ...save, trainingIntensity: "Balanced", currentMatchday: 8 },
      save.players,
    );
    const aiYoung = balanced.find(
      (player) => player.clubId !== save.clubId && player.age <= 23,
    )!;
    const seedAiYoung = save.players.find(
      (player) => player.id === aiYoung.id,
    )!;
    expect(aiYoung.level).toBe(seedAiYoung.level + 1);

    const veterans = save.players.filter((player) => player.age >= 33);
    if (veterans.length > 0) {
      const declined = applyTraining(
        { ...save, trainingIntensity: "Balanced", currentMatchday: 4 },
        save.players,
      );
      for (const veteran of veterans) {
        expect(declined.find((player) => player.id === veteran.id)!.level).toBe(
          veteran.level - 1,
        );
      }
    }
  });
});

describe("end of season recognition", () => {
  it("grants superstar status to award winners and top performers, revising market values", () => {
    const save = createTestCareer();
    const awards = {
      season: save.season,
      goldenBootPlayerId: "star-forward",
      goldenGlovePlayerId: undefined,
      playerOfTheSeasonPlayerId: undefined,
    };
    const players = [
      {
        ...save.players[0],
        id: "star-forward",
        goals: 8,
        assists: 2,
        marketValue: 20,
        age: 26,
      },
      {
        ...save.players[1],
        id: "solid-playmaker",
        goals: 4,
        assists: 8,
        marketValue: 20,
        age: 26,
      },
      {
        ...save.players[2],
        id: "quiet-veteran",
        goals: 0,
        assists: 0,
        marketValue: 20,
        age: 30,
      },
    ];
    const recognised = applyEndOfSeasonRecognition(players, awards);

    const star = recognised.find((player) => player.id === "star-forward")!;
    expect(star.superstar).toBe(true);
    expect(star.marketValue).toBe(22);

    const playmaker = recognised.find(
      (player) => player.id === "solid-playmaker",
    )!;
    expect(playmaker.superstar).toBe(true);
    expect(playmaker.marketValue).toBe(22);

    const veteran = recognised.find((player) => player.id === "quiet-veteran")!;
    expect(veteran.superstar).toBe(false);
    expect(veteran.marketValue).toBe(19);
  });
});

describe("resetPlayersForNewSeason", () => {
  it("archives season stats into history and resets current-season counters", () => {
    const save = createTestCareer();
    const withStats = save.players.map((player, index) =>
      index === 0
        ? {
            ...player,
            goals: 5,
            assists: 2,
            appearances: 10,
            minutesPlayed: 900,
          }
        : player,
    );
    const reset = resetPlayersForNewSeason(withStats, "2025/26");
    const first = reset[0];
    expect(first.age).toBe(withStats[0].age + 1);
    expect(first).toMatchObject({
      goals: 0,
      assists: 0,
      appearances: 0,
      minutesPlayed: 0,
    });
    expect(first.seasonHistory).toHaveLength(1);
    expect(first.seasonHistory[0]).toMatchObject({
      season: "2025/26",
      clubId: first.clubId,
      goals: 5,
      assists: 2,
      appearances: 10,
    });
  });

  it("clears injuries and suspensions and refreshes condition and morale", () => {
    const save = createTestCareer();
    const worn = save.players.map((player, index) =>
      index === 0
        ? {
            ...player,
            injured: true,
            injuryWeeks: 2,
            suspensionWeeks: 1,
            yellowCards: 3,
            redCards: 1,
            condition: 60,
            morale: 40,
          }
        : player,
    );
    expect(resetPlayersForNewSeason(worn, "2025/26")[0]).toMatchObject({
      injured: false,
      injuryWeeks: 0,
      suspensionWeeks: 0,
      yellowCards: 0,
      redCards: 0,
      condition: 100,
      morale: 75,
    });
  });
});

describe("advanceMatchday season rollover", () => {
  it("archives awards, resets stats, ages players, and rebuilds the season", () => {
    const save = createTestCareer();
    const withStats = save.players.map((player, index) =>
      index === 0
        ? { ...player, goals: 12, appearances: 8, minutesPlayed: 720 }
        : index === 1
          ? { ...player, assists: 10 }
          : player,
    );
    const advanced = advanceMatchday(
      { ...save, players: withStats, currentMatchday: 99 },
      clubs,
    );

    expect(advanced.seasonEnded).toBe(true);
    expect(advanced.save.season).toBe("2026/27");
    expect(advanced.save.currentMatchday).toBe(1);
    expect(
      advanced.save.leagueTable.every(
        (row) => row.played === 0 && row.points === 0 && row.gd === 0,
      ),
    ).toBe(true);
    expect(
      advanced.save.cupMatches.every((match) => match.status === "scheduled"),
    ).toBe(true);
    expect(
      advanced.save.players.every(
        (player) =>
          player.goals === 0 &&
          player.assists === 0 &&
          player.appearances === 0,
      ),
    ).toBe(true);
    expect(advanced.save.players[0].age).toBe(save.players[0].age + 1);
    const promotedCount =
      save.youthAcademy.length + 3 - advanced.save.youthAcademy.length;
    expect(promotedCount).toBeGreaterThanOrEqual(2);
    expect(promotedCount).toBeLessThanOrEqual(3);
    expect(advanced.save.players).toHaveLength(
      save.players.length + promotedCount,
    );
    expect(
      advanced.save.players
        .filter((player) => save.players.some((old) => old.id === player.id))
        .every((player) =>
          player.seasonHistory.some((entry) => entry.season === "2025/26"),
        ),
    ).toBe(true);
    expect(advanced.save.lastSeasonSummary?.promotedYouth).toHaveLength(
      promotedCount,
    );
    expect(advanced.save.seasonAwards).toHaveLength(1);
    expect(advanced.save.seasonAwards[0].season).toBe("2025/26");
    expect(advanced.save.seasonAwards[0].goldenBootPlayerId).toBe(
      withStats[0].id,
    );
    expect(advanced.save.youthAcademy).toHaveLength(
      save.youthAcademy.length + 3 - promotedCount,
    );
  });

  it("updates club levels from season performance and objectives", () => {
    const save = createTestCareer(clubs[3].id);
    const unmetObjectives = save.boardObjectives.map((objective) => ({
      ...objective,
      target: objective.id === "league-position" ? 0 : 99,
      current: 0,
      completed: false,
    }));
    const table = save.leagueTable.map((row, index) =>
      index === 3
        ? { ...row, pos: 6, points: 0 }
        : { ...row, points: [18, 15, 12, 9, 6][index < 3 ? index : index - 1] },
    );
    const advanced = advanceMatchday(
      {
        ...save,
        boardObjectives: unmetObjectives,
        currentMatchday: 99,
        leagueTable: table,
      },
      clubs,
    );

    expect(advanced.seasonEnded).toBe(true);
    expect(advanced.save.clubLevels[clubs[3].id]).toBe(63);
    expect(advanced.save.clubLevels[clubs[5].id]).toBe(56);
    expect(
      advanced.save.boardObjectives.map((objective) => objective.target),
    ).toEqual([3, 19, 2]);
  });

  it("auto-promotes academy players up to the maximum squad size", () => {
    const save = createTestCareer();
    const squad = save.players.filter(
      (player) => player.clubId === save.clubId,
    );
    const filler = Array.from(
      { length: Math.max(0, 25 - squad.length) },
      (_, index) => ({
        ...squad[0],
        id: `filler-${index}`,
        name: `Filler ${index}`,
      }),
    );
    const advanced = advanceMatchday(
      {
        ...save,
        players: [...save.players, ...filler],
        retiringPlayerIds: [],
        currentMatchday: 99,
      },
      clubs,
    );
    const promoted = advanced.save.lastSeasonSummary?.promotedYouth ?? [];
    expect(promoted).toHaveLength(1);
  });

  it("archives league and cup trophies at the season rollover", () => {
    const save = createTestCareer();
    const engFinalMatchId = `cup-england-final`;
    const cupMatches = save.cupMatches.map((match) =>
      match.id === engFinalMatchId
        ? {
            ...match,
            status: "played" as const,
            homeClubId: clubs[1].id,
            awayClubId: clubs[2].id,
            homeGoals: 2,
            awayGoals: 1,
            winnerClubId: clubs[1].id,
          }
        : match,
    );
    const advanced = advanceMatchday(
      { ...save, cupMatches, currentMatchday: 99 },
      clubs,
    );

    expect(advanced.save.trophyHistory).toEqual([
      { season: "2025/26", competition: "League", clubId: clubs[0].id },
      { season: "2025/26", competition: "Domestic Cup", clubId: clubs[1].id },
      {
        season: "2025/26",
        competition: "Club World Cup",
        clubId: expect.any(String),
      },
    ]);
  });

  it("automatically renews affordable final-year contracts and records the bonuses", () => {
    const save = createTestCareer(clubs[0].id);
    const managedExpiringIndex = save.players.findIndex(
      (player) => player.clubId === clubs[0].id,
    );
    const aiExpiringIndex = save.players.findIndex(
      (player) => player.clubId === clubs[1].id,
    );
    const players = save.players.map((player, index) =>
      index === managedExpiringIndex || index === aiExpiringIndex
        ? { ...player, contractYearsRemaining: 1, salary: 1 }
        : player,
    );
    const advanced = advanceMatchday(
      { ...save, players, currentMatchday: 99 },
      clubs,
    );

    const managedPlayer = advanced.save.players[managedExpiringIndex];
    const aiPlayer = advanced.save.players[aiExpiringIndex];
    expect(managedPlayer.contractYearsRemaining).toBe(2);
    expect(managedPlayer.salary).toBe(1.1);
    expect(aiPlayer.contractYearsRemaining).toBe(2);
    expect(advanced.save.transactions).toContainEqual(
      expect.objectContaining({
        description: `Automatic contract renewal: ${managedPlayer.name}`,
        category: "renewal",
        amount: -0.8,
      }),
    );
    expect(advanced.save.economy.budget).toBe(42.2);
  });

  it("leaves final-year contracts to expire when the club cannot afford renewal", () => {
    const save = createTestCareer(clubs[0].id);
    const expiringIndex = save.players.findIndex(
      (player) => player.clubId === clubs[0].id,
    );
    const players = save.players.map((player, index) =>
      index === expiringIndex
        ? { ...player, contractYearsRemaining: 1, salary: 1 }
        : player,
    );
    const advanced = advanceMatchday(
      {
        ...save,
        players,
        currentMatchday: 99,
        economy: { ...save.economy, budget: 0 },
      },
      clubs,
    );

    expect(advanced.save.players[expiringIndex]).toMatchObject({
      contractYearsRemaining: 0,
      salary: 1,
    });
    expect(advanced.save.transactions).toContainEqual(
      expect.objectContaining({
        description: expect.stringContaining("League finish reward"),
        category: "other",
        amount: 25,
      }),
    );
    expect(advanced.save.economy.budget).toBe(33);
  });
});

describe("advanceMatchday", () => {
  it("credits appearances to each club’s effective XI and advances the matchday", () => {
    const save = createTestCareer();
    const advanced = advanceMatchday(save, clubs);
    expect(advanced.results).toHaveLength(160);
    expect(advanced.save.currentMatchday).toBe(2);
    expect(advanced.save.economy.budget).not.toBe(save.economy.budget);
    expect(
      advanced.save.transactions.map((transaction) => transaction.category),
    ).toEqual(["tickets", "advertising", "wages"]);
    expect(advanced.save.transactions[0].date).toBe(save.currentDate);
    expect(
      advanced.save.transactions[advanced.save.transactions.length - 1]
        .balanceAfter,
    ).toBe(advanced.save.economy.budget);
    const effective = resolveEffectiveXI(
      save.players,
      save.clubId,
      "4-3-3",
      save.startingXI,
    );
    const participants = advanced.save.players.filter(
      (player) =>
        player.clubId === save.clubId && effective.includes(player.id),
    );
    const reserves = advanced.save.players.filter(
      (player) =>
        player.clubId === save.clubId && !effective.includes(player.id),
    );
    expect(participants.every((player) => player.appearances > 0)).toBe(true);
    expect(reserves.every((player) => player.appearances === 0)).toBe(true);
  });

  it("uses a manually played result while simulating the rest of the matchday", () => {
    const save = createTestCareer();
    const fixture = save.fixtures.find(
      (item) =>
        item.matchday === save.currentMatchday &&
        (item.homeClubId === save.clubId || item.awayClubId === save.clubId),
    );
    const home = clubs.find((club) => club.id === fixture?.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture?.awayClubId)!;
    const manualResult = {
      homeClub: home.name,
      awayClub: away.name,
      homeGoals: 4,
      awayGoals: 0,
      homeShots: 9,
      awayShots: 1,
      possession: [70, 30] as [number, number],
      substitutions: [],
    };

    const advanced = advanceMatchday(save, clubs, manualResult);
    const savedFixture = advanced.save.fixtures.find(
      (item) => item.id === fixture?.id,
    );

    expect(advanced.results).toContainEqual(
      expect.objectContaining({
        homeClub: home.name,
        awayClub: away.name,
        homeGoals: 4,
        awayGoals: 0,
        matchday: save.currentMatchday,
      }),
    );
    expect(savedFixture?.played).toBe(true);
    expect(savedFixture?.result).toMatchObject({ homeGoals: 4, awayGoals: 0 });
    expect(advanced.save.currentMatchday).toBe(save.currentMatchday + 1);
    expect(advanced.save.matchHistory).toHaveLength(advanced.results.length);
    const homeRow = advanced.save.leagueTable.find(
      (row) => row.club === home.name,
    )!;
    const awayRow = advanced.save.leagueTable.find(
      (row) => row.club === away.name,
    )!;
    expect(homeRow).toMatchObject({
      played: 1,
      won: 1,
      points: 3,
      gd: 4,
      gf: 4,
    });
    expect(awayRow).toMatchObject({ played: 1, lost: 1, points: 0, gd: -4 });
  });

  it("keeps a new yellow-card suspension active for the next matchday", () => {
    const save = createTestCareer();
    const fixture = save.fixtures.find(
      (item) =>
        item.matchday === save.currentMatchday &&
        (item.homeClubId === save.clubId || item.awayClubId === save.clubId),
    )!;
    const home = clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = clubs.find((club) => club.id === fixture.awayClubId)!;
    const targetIndex = save.players.findIndex(
      (player) =>
        player.clubId === save.clubId && save.startingXI.includes(player.id),
    );
    const target = save.players[targetIndex];
    const players = save.players.map((player, index) =>
      index === targetIndex ? { ...player, yellowCards: 4 } : player,
    );
    const manualResult = {
      homeClub: home.name,
      awayClub: away.name,
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      possession: [50, 50] as [number, number],
      events: [
        {
          id: "yellow-milestone",
          minute: 20,
          type: "yellow-card" as const,
          side: (target.clubId === home.id ? "home" : "away") as
            | "home"
            | "away",
          clubId: target.clubId,
          clubName: home.id === target.clubId ? home.name : away.name,
          playerId: target.id,
          playerName: target.name,
          homeScore: 0,
          awayScore: 0,
        },
      ],
    };

    const firstMatchday = advanceMatchday(
      { ...save, players },
      clubs,
      manualResult,
    );
    expect(firstMatchday.save.players[targetIndex]).toMatchObject({
      yellowCards: 5,
      suspensionWeeks: 1,
    });

    const secondMatchday = advanceMatchday(firstMatchday.save, clubs);
    expect(secondMatchday.save.players[targetIndex]).toMatchObject({
      yellowCards: 5,
      suspensionWeeks: 0,
    });
    expect(secondMatchday.save.players[targetIndex].appearances).toBe(
      firstMatchday.save.players[targetIndex].appearances,
    );
  });
});
