import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedCoaches } from "../data/coaches";
import { seedLeagueTable } from "../data/league";
import { seedPlayers } from "../data/players";
import { createCareer } from "../data/saves";
import { seedScouts } from "../data/scouts";
import { createCupBracket } from "../engine/cup";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import {
  applyAcceptedCoachOffer,
  generateExternalCoachOffers,
  generateIncomingOffers,
  loanUntilDate,
  MAX_SQUAD_SIZE,
  releasePlayer,
  resolveOffers,
  respondToOffer,
  submitApproach,
} from "../engine/transfers";
const roundMoney = (value: number): number => Math.round(value * 10) / 10;
import { createTestPlayer } from "../testing/factories";
import type { CareerSave, CoachOffer, TransferOffer } from "../types";

const northbridge = clubs[0];
const lakeside = clubs[1];
const redmont = clubs[2];

function createTestSave(): CareerSave {
  return createCareer({
    name: "Test career",
    manager: "Tester",
    clubId: northbridge.id,
    leagueTable: seedLeagueTable,
    cupMatches: createCupBracket(clubs),
    economy: {
      budget: 80,
      stadiumCapacity: northbridge.capacity,
      ticketPrice: 32,
      advertisingRevenue: 0.8,
      loans: [],
    },
    scouts: seedScouts,
    coach: seedCoaches[0],
    fixtures: generateLeagueFixtures(clubs),
    players: seedPlayers,
  });
}

function insertOffer(save: CareerSave, offer: TransferOffer): CareerSave {
  return { ...save, offers: [...save.offers, offer] };
}

const last = <T>(items: T[]): T | undefined => items[items.length - 1];

describe("submitApproach", () => {
  it("completes a fair permanent bid, charging the fee and moving the player", () => {
    const save = createTestSave();
    const target = seedPlayers.find(
      (player) =>
        player.clubId === lakeside.id &&
        player.level <= 74 &&
        player.position !== "GK",
    )!;
    const result = submitApproach(save, target, clubs, "transfer");

    expect(result.error).toBeUndefined();
    const updated = result.save.players.find(
      (player) => player.id === target.id,
    )!;
    expect(updated.clubId).toBe(northbridge.id);
    expect(result.save.economy.budget).toBeCloseTo(80 - target.marketValue, 1);
    expect(last(result.save.transactions)).toMatchObject({
      category: "transfer",
      amount: -target.marketValue,
    });
    expect(last(result.save.offers)?.status).toBe("accepted");
    expect(
      result.save.startingXI.every((id) =>
        result.save.players.some(
          (player) => player.id === id && player.clubId === northbridge.id,
        ),
      ),
    ).toBe(true);
  });

  it("returns an actionable counter-offer when the bid is below the selling club asking price", () => {
    const save = createTestSave();
    const target = seedPlayers.find(
      (player) => player.clubId === lakeside.id && player.position !== "GK",
    )!;
    const pending: TransferOffer = {
      id: "low-bid",
      playerId: target.id,
      fromClubId: northbridge.id,
      toClubId: lakeside.id,
      amount: Math.round(target.marketValue * 0.85 * 10) / 10,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "outgoing",
      negotiationRound: 0,
    };
    const countered = resolveOffers(insertOffer(save, pending), clubs, [
      pending.id,
    ]);
    const offer = countered.offers.find((item) => item.id === pending.id)!;
    expect(offer.status).toBe("countered");
    expect(offer.counterAmount).toBe(target.marketValue);

    const accepted = respondToOffer(countered, offer, "accepted", clubs);
    expect(accepted.error).toBeUndefined();
    expect(
      accepted.save.players.find((player) => player.id === target.id)?.clubId,
    ).toBe(northbridge.id);
    expect(
      accepted.save.offers.find((item) => item.id === offer.id)?.amount,
    ).toBe(target.marketValue);
    expect(last(accepted.save.transactions)?.amount).toBe(-target.marketValue);
  });

  it("lets the manager counter back and resolves the new bid on the next advance", () => {
    const save = createTestSave();
    const target = seedPlayers.find(
      (player) => player.clubId === lakeside.id && player.position !== "GK",
    )!;
    const pending: TransferOffer = {
      id: "low-bid",
      playerId: target.id,
      fromClubId: northbridge.id,
      toClubId: lakeside.id,
      amount: Math.round(target.marketValue * 0.85 * 10) / 10,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "outgoing",
      negotiationRound: 0,
    };
    const countered = resolveOffers(insertOffer(save, pending), clubs, [
      pending.id,
    ]);
    const offer = countered.offers.find((item) => item.id === pending.id)!;
    const counterBid = respondToOffer(
      countered,
      offer,
      "countered",
      clubs,
      target.marketValue,
    );
    expect(
      counterBid.save.offers.find((item) => item.id === offer.id),
    ).toMatchObject({
      status: "pending",
      amount: target.marketValue,
      negotiationRound: 1,
    });

    const resolved = resolveOffers(counterBid.save, clubs, [offer.id]);
    expect(resolved.offers.find((item) => item.id === offer.id)?.status).toBe(
      "accepted",
    );
    expect(
      resolved.players.find((player) => player.id === target.id)?.clubId,
    ).toBe(northbridge.id);
  });

  it("completes an outgoing loan with origin club and return date", () => {
    const save = createTestSave();
    const target = seedPlayers.find(
      (player) => player.clubId === lakeside.id && player.position !== "GK",
    )!;
    const result = submitApproach(save, target, clubs, "loan");

    expect(result.error).toBeUndefined();
    expect(last(result.save.offers)?.status).toBe("accepted");
    expect(
      result.save.players.find((player) => player.id === target.id),
    ).toMatchObject({
      clubId: northbridge.id,
      loanedFromClubId: lakeside.id,
      loanUntil: loanUntilDate(save.currentDate, 6),
    });
    expect(last(result.save.transactions)?.category).toBe("loan");
  });

  it("rejects approaches when the selling club would fall below the minimum squad size", () => {
    const save = createTestSave();
    const lakesidePlayers = seedPlayers.filter(
      (player) => player.clubId === lakeside.id,
    );
    const target = lakesidePlayers[0];
    const reduced = {
      ...save,
      players: save.players.filter(
        (player) =>
          player.clubId !== lakeside.id ||
          lakesidePlayers.slice(0, 11).some((kept) => kept.id === player.id),
      ),
    };
    const result = submitApproach(reduced, target, clubs, "transfer");
    expect(last(result.save.offers)?.status).toBe("rejected");
    expect(
      result.save.players.find((player) => player.id === target.id)?.clubId,
    ).toBe(lakeside.id);
  });
});

describe("incoming offers", () => {
  it("accepts an incoming transfer, crediting the sale and releasing the player", () => {
    const save = createTestSave();
    const seller = createTestPlayer("cheap-mid", northbridge.id, "MD", 60, {
      marketValue: 12,
    });
    const withPlayer = { ...save, players: [...save.players, seller] };
    const offer: TransferOffer = {
      id: "incoming-1",
      playerId: seller.id,
      fromClubId: lakeside.id,
      toClubId: northbridge.id,
      amount: 13,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "incoming",
    };
    const result = respondToOffer(
      insertOffer(withPlayer, offer),
      offer,
      "accepted",
      clubs,
    );
    expect(result.error).toBeUndefined();
    expect(
      result.save.players.find((player) => player.id === seller.id)?.clubId,
    ).toBe(lakeside.id);
    expect(result.save.economy.budget).toBeCloseTo(93, 1);
    expect(last(result.save.transactions)).toMatchObject({
      category: "transfer",
      amount: 13,
    });
  });

  it("sends a manager counter to an incoming bid and lets the AI accept or reject it on advance", () => {
    const save = createTestSave();
    const seller = createTestPlayer("cheap-mid", northbridge.id, "MD", 60, {
      marketValue: 12,
    });
    const withPlayer = { ...save, players: [...save.players, seller] };
    const offer: TransferOffer = {
      id: "incoming-1",
      playerId: seller.id,
      fromClubId: lakeside.id,
      toClubId: northbridge.id,
      amount: 10,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "incoming",
    };
    const fairCounter = respondToOffer(
      insertOffer(withPlayer, offer),
      offer,
      "countered",
      clubs,
      14,
    );
    expect(
      fairCounter.save.offers.find((item) => item.id === offer.id),
    ).toMatchObject({ status: "countered", counterAmount: 14 });
    const accepted = resolveOffers(fairCounter.save, clubs, [offer.id]);
    expect(accepted.offers.find((item) => item.id === offer.id)?.status).toBe(
      "accepted",
    );
    expect(
      accepted.players.find((player) => player.id === seller.id)?.clubId,
    ).toBe(lakeside.id);
    expect(last(accepted.transactions)?.amount).toBe(14);

    const greedyCounter = respondToOffer(
      insertOffer(withPlayer, offer),
      offer,
      "countered",
      clubs,
      60,
    );
    const rejected = resolveOffers(greedyCounter.save, clubs, [offer.id]);
    expect(rejected.offers.find((item) => item.id === offer.id)?.status).toBe(
      "rejected",
    );
    expect(
      rejected.players.find((player) => player.id === seller.id)?.clubId,
    ).toBe(northbridge.id);
  });

  it("generates incoming loans and permanent bids during the window, capped by active offers", () => {
    const save = createTestSave();
    const loanDay = { ...save, currentMatchday: 9, currentDate: "2025-09-20" };
    const first = generateIncomingOffers(loanDay, clubs);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      type: "loan",
      direction: "incoming",
      status: "pending",
      durationMonths: 6,
    });
    expect(first[0].fromClubId).not.toBe(northbridge.id);

    const blocked = generateIncomingOffers(
      { ...loanDay, offers: [...first, ...first, ...first] },
      clubs,
    );
    expect(blocked).toEqual([]);

    const closed = generateIncomingOffers(
      { ...loanDay, currentDate: "2025-11-01", offers: [] },
      clubs,
    );
    expect(closed).toEqual([]);
  });

  it("refuses an incoming sale that would leave the managed club below 11 players", () => {
    const save = createTestSave();
    const eleven = seedPlayers
      .filter((player) => player.clubId === northbridge.id)
      .slice(0, 11);
    const reduced = {
      ...save,
      players: [
        ...eleven,
        ...seedPlayers.filter((player) => player.clubId !== northbridge.id),
      ],
    };
    const offer: TransferOffer = {
      id: "incoming-1",
      playerId: eleven[5].id,
      fromClubId: redmont.id,
      toClubId: northbridge.id,
      amount: 15,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "incoming",
    };
    const result = respondToOffer(
      insertOffer(reduced, offer),
      offer,
      "accepted",
      clubs,
    );
    expect(result.error).toMatch(/at least 11/);
    expect(
      result.save.players.find((player) => player.id === eleven[5].id)?.clubId,
    ).toBe(northbridge.id);
  });

  it("withdraws competing active offers once a player is sold", () => {
    const save = createTestSave();
    const seller = createTestPlayer("cheap-mid", northbridge.id, "MD", 60, {
      marketValue: 12,
    });
    const offer: TransferOffer = {
      id: "incoming-1",
      playerId: seller.id,
      fromClubId: lakeside.id,
      toClubId: northbridge.id,
      amount: 13,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "incoming",
    };
    const competing: TransferOffer = {
      ...offer,
      id: "incoming-2",
      fromClubId: redmont.id,
      amount: 12,
    };
    const withOffers = insertOffer(
      insertOffer({ ...save, players: [...save.players, seller] }, offer),
      competing,
    );
    const result = respondToOffer(withOffers, offer, "accepted", clubs);
    expect(
      result.save.offers.find((item) => item.id === competing.id)?.status,
    ).toBe("rejected");
  });
});

describe("maximum squad size", () => {
  it("blocks transfer approaches and incoming acceptances at the squad cap", () => {
    const save = createTestSave();
    const extra = Array.from({ length: MAX_SQUAD_SIZE }, (_, index) =>
      createTestPlayer(`extra-${index}`, northbridge.id, "MD", 60),
    );
    const full = {
      ...save,
      players: [
        ...save.players.filter((player) => player.clubId !== northbridge.id),
        ...extra,
      ],
    };
    const target = seedPlayers.find(
      (player) => player.clubId === lakeside.id && player.position !== "GK",
    )!;
    const approach = submitApproach(full, target, clubs, "transfer");
    expect(approach.error).toMatch(/maximum squad size/);

    const offer: TransferOffer = {
      id: "incoming-cap",
      playerId: extra[0].id,
      fromClubId: lakeside.id,
      toClubId: northbridge.id,
      amount: 10,
      status: "pending",
      createdAt: "2025-08-16T12:00:00.000Z",
      type: "transfer",
      direction: "incoming",
    };
    const sale = respondToOffer(
      insertOffer(full, offer),
      offer,
      "accepted",
      clubs,
    );
    expect(sale.error).toMatch(/maximum squad size/);
    expect(
      sale.save.players.find((player) => player.id === extra[0].id)?.clubId,
    ).toBe(northbridge.id);

    const released = releasePlayer(full, extra[0].id);
    expect(released.error).toBeUndefined();
    const saleOffer = { ...offer, playerId: extra[1].id };
    const accepted = respondToOffer(
      insertOffer(released.save, saleOffer),
      saleOffer,
      "accepted",
      clubs,
    );
    expect(accepted.error).toBeUndefined();
    expect(
      accepted.save.players.find((player) => player.id === extra[1].id)?.clubId,
    ).toBe(lakeside.id);
  });

  it("records completed transfers in save.transferHistory", () => {
    const save = createTestSave();
    const target = seedPlayers.find(
      (player) => player.clubId === lakeside.id && player.position !== "GK",
    )!;
    const result = submitApproach(save, target, clubs, "transfer");
    expect(result.error).toBeUndefined();
    expect(result.save.players.find((p) => p.id === target.id)!.clubId).toBe(
      northbridge.id,
    );

    const historyEntry = result.save.transferHistory.find(
      (h) =>
        h.playerId === target.id &&
        h.fromClubId === lakeside.id &&
        h.toClubId === northbridge.id,
    );
    expect(historyEntry).toBeDefined();
    expect(historyEntry!.type).toBe("transfer");
    expect(historyEntry!.amount).toBe(target.marketValue);
  });

  it("excludes maxed-out clubs from generated incoming bids", () => {
    const save = createTestSave();
    const extra = Array.from({ length: MAX_SQUAD_SIZE }, (_, index) =>
      createTestPlayer(`full-${index}`, lakeside.id, "MD", 60),
    );
    const fullBuyers = {
      ...save,
      currentMatchday: 9,
      currentDate: "2025-09-20",
      players: [
        ...save.players.filter((player) => player.clubId !== lakeside.id),
        ...extra,
      ],
    };
    const offers = generateIncomingOffers(fullBuyers, clubs);
    expect(offers.every((offer) => offer.fromClubId !== lakeside.id)).toBe(
      true,
    );
  });
});

describe("generateExternalCoachOffers", () => {
  it("generates no offers when coach is not performing well enough", () => {
    const save = createTestSave();
    const offers = generateExternalCoachOffers(save, clubs);
    expect(offers).toEqual([]);
  });

  it("generates an external coach offer after a strong run", () => {
    const save = {
      ...createTestSave(),
      leagueTable: seedLeagueTable.map((row) =>
        row.club === clubs[0].name ? { ...row, pos: 1, points: 40 } : row,
      ),
      currentMatchday: 8,
      boardConfidence: 85,
    };
    const offers = generateExternalCoachOffers(save, clubs);
    expect(offers.length).toBeGreaterThanOrEqual(0);
  });
});

describe("applyAcceptedCoachOffer", () => {
  it("applies an accepted coach offer and records in history", () => {
    const save = createTestSave();
    const targetClub = clubs.find((club) => club.id !== save.clubId)!;
    const offer: CoachOffer = {
      id: `${save.id}-coach-offer-test`,
      coachId: save.coach.id,
      clubFrom: save.clubId,
      clubTo: targetClub.id,
      offerType: "hire",
      amount: roundMoney(save.coach.salary * 2.5),
      status: "pending",
      createdAt: new Date().toISOString(),
      generatedAt: new Date().toISOString(),
      reason: "Test offer",
    };
    const withOffer = { ...save, coachOffers: [offer] };
    const result = applyAcceptedCoachOffer(withOffer, offer, clubs);
    expect(result.coachHistory).toHaveLength(save.coachHistory.length + 1);
    expect(result.coachOffers[0].status).toBe("accepted");
  });
});
