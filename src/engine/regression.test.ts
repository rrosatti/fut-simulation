import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedCoaches } from "../data/coaches";
import { seedLeagueTable } from "../data/league";
import { seedPlayers } from "../data/players";
import { createCareer } from "../data/saves";
import { scoutCandidates, seedScouts } from "../data/scouts";
import { refreshBoard } from "../engine/board";
import { createCupBracket } from "../engine/cup";
import { sponsorOffers, signSponsor } from "../engine/finance";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import { scoutRecommendations, scoutingLeagues } from "../engine/scouting";
import { advanceMatchday } from "../engine/season";
import {
  generateIncomingOffers,
  MINIMUM_SQUAD_SIZE,
  resolveOffers,
  respondToOffer,
  squadCount,
  submitApproach,
} from "../engine/transfers";
import type { CareerSave, Club } from "../types";

function careerClubs(save: CareerSave): Club[] {
  return clubs.map((club) => ({
    ...club,
    division: save.clubDivisions?.[club.id] ?? club.division,
    level: save.clubLevels?.[club.id] ?? club.level,
  }));
}

function assertInvariants(save: CareerSave, world: Club[]): void {
  const clubIds = new Set(world.map((club) => club.id));
  expect(save.players.every((player) => clubIds.has(player.clubId))).toBe(true);
  for (const club of world) {
    expect(squadCount(save.players, club.id)).toBeGreaterThanOrEqual(
      MINIMUM_SQUAD_SIZE,
    );
  }
  expect(
    save.startingXI.every((id) =>
      save.players.some(
        (player) => player.id === id && player.clubId === save.clubId,
      ),
    ),
  ).toBe(true);
  expect(
    new Set(save.transactions.map((transaction) => transaction.id)).size,
  ).toBe(save.transactions.length);
  expect(save.economy.budget).toBeCloseTo(
    save.transactions.length
      ? save.transactions[save.transactions.length - 1].balanceAfter
      : save.economy.budget,
    2,
  );
  expect(Number.isFinite(save.economy.budget)).toBe(true);
  expect(
    save.offers.every(
      (offer) => Number.isFinite(offer.amount) && offer.amount > 0,
    ),
  ).toBe(true);
  expect(
    save.players.every(
      (player) =>
        Number.isFinite(player.level) && Number.isFinite(player.marketValue),
    ),
  ).toBe(true);
}

describe("full career regression", () => {
  it("keeps two seasons with sponsors, scouting, transfers, cup rounds and rollovers consistent", () => {
    const initial = createCareer({
      name: "Regression save",
      manager: "Tester",
      clubId: clubs[0].id,
      leagueTable: seedLeagueTable,
      cupMatches: createCupBracket(clubs),
      economy: {
        budget: 80,
        stadiumCapacity: clubs[0].capacity,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
      scouts: seedScouts,
      coach: seedCoaches[0],
      fixtures: generateLeagueFixtures(clubs),
      players: seedPlayers,
    });
    let save: CareerSave = {
      ...initial,
      economy: sponsorOffers(80).reduce(signSponsor, initial.economy),
    };
    let approaches = 0;
    let incomingResponses = 0;

    for (let turn = 0; turn < 28; turn += 1) {
      const world = careerClubs(save);
      if (turn === 2) {
        const target = save.players.find(
          (player) => player.clubId === clubs[1].id && player.position !== "GK",
        )!;
        const approached = submitApproach(save, target, world, "transfer");
        save = approached.save;
        approaches += 1;
      }
      if (turn % 4 === 1) {
        const target = save.players.find(
          (player) => player.clubId === clubs[2].id && player.position !== "GK",
        )!;
        save = submitApproach(save, target, world, "loan").save;
      }
      const pendingIncoming = save.offers.find(
        (offer) => offer.direction === "incoming" && offer.status === "pending",
      );
      if (pendingIncoming && incomingResponses < 3) {
        save = respondToOffer(
          save,
          pendingIncoming,
          incomingResponses % 2 === 0 ? "countered" : "accepted",
          world,
          pendingIncoming.amount * 1.05,
        ).save;
        incomingResponses += 1;
      }
      const advanced = advanceMatchday(JSON.parse(JSON.stringify(save)), world);
      const managedClub =
        world.find((club) => club.id === save.clubId) || world[0];
      const refreshed = refreshBoard(advanced.save, managedClub);
      const resolved = resolveOffers(refreshed, world);
      const incoming =
        !advanced.seasonEnded && !save.pendingCupRound
          ? generateIncomingOffers(resolved, world)
          : [];
      save = { ...resolved, offers: [...resolved.offers, ...incoming] };
      assertInvariants(save, careerClubs(save));

      const leagues = scoutingLeagues(careerClubs(save));
      expect(leagues.length).toBeGreaterThan(0);
      expect(
        save.scouts.every((scout) => leagues.includes(scout.assignedLeague)),
      ).toBe(true);
      const recommendations = scoutRecommendations(
        save.scouts,
        save.players,
        careerClubs(save),
        managedClub,
        save.ignoredScoutTargetIds,
      );
      expect(
        recommendations.every((item) => item.player.clubId !== save.clubId),
      ).toBe(true);
    }

    expect(save.season).toBe("2027/28");
    expect(approaches).toBe(1);
    expect(incomingResponses).toBeGreaterThan(0);
    expect(save.seasonAwards).toHaveLength(2);
    expect(save.trophyHistory.length).toBeGreaterThanOrEqual(2);
    expect(save.lastSeasonSummary?.season).toBe("2026/27");
    expect(scoutCandidates.length).toBeGreaterThan(seedScouts.length);
  });
});
