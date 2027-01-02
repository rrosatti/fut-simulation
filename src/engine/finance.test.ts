import { describe, expect, it } from "vitest";
import {
  applyMatchdayFinance,
  applyTransactions,
  sponsorOffers,
  sponsorTierForLevel,
} from "./finance";
import { seedCoaches } from "../data/coaches";
import { seedScouts } from "../data/scouts";
import { seedPlayers } from "../data/players";

describe("sponsorOffers", () => {
  it("matches brand tier and payment scale to club level", () => {
    expect(sponsorTierForLevel(87)).toBe("Huge");
    expect(sponsorTierForLevel(68)).toBe("Big");
    expect(sponsorTierForLevel(55)).toBe("Mid");
    expect(sponsorTierForLevel(45)).toBe("Small");

    const huge = sponsorOffers(87, "2025/26");
    const small = sponsorOffers(45, "2025/26");
    expect(huge.map((offer) => offer.tier)).toEqual(["Huge", "Huge", "Huge"]);
    expect(small.map((offer) => offer.tier)).toEqual([
      "Small",
      "Small",
      "Small",
    ]);
    expect(huge[0].payment).toBeGreaterThan(small[0].payment);
    expect(huge.map((offer) => offer.company)).toEqual([
      "Meridian Global",
      "Orbit Rail",
      "Vantage Air",
    ]);
    expect(small.map((offer) => offer.company)).toEqual([
      "Copper Kettle Coffee",
      "Meadowline News",
      "Brightside Bakery",
    ]);
  });

  it("rotates brands across seasons without duplicating a placement offer", () => {
    const first = sponsorOffers(78, "2025/26");
    const next = sponsorOffers(78, "2026/27");
    expect(new Set(first.map((o) => o.company)).size).toBe(3);
    expect(new Set(next.map((o) => o.company)).size).toBe(3);
    expect(next[0].company).not.toBe(first[0].company);
    expect(next[0].payment).toBe(first[0].payment);
  });
});

describe("applyTransactions", () => {
  it("records entries with running balances", () => {
    const result = applyTransactions([], 10, "2025/26", "2025-08-16", [
      { description: "Ticket income", category: "tickets", amount: 1.194 },
      { description: "Wages", category: "wages", amount: -0.35 },
    ]);

    expect(result.balance).toBe(10.84);
    expect(result.transactions).toEqual([
      {
        id: "tx-1",
        season: "2025/26",
        date: "2025-08-16",
        description: "Ticket income",
        category: "tickets",
        amount: 1.19,
        balanceAfter: 11.19,
      },
      {
        id: "tx-2",
        season: "2025/26",
        date: "2025-08-16",
        description: "Wages",
        category: "wages",
        amount: -0.35,
        balanceAfter: 10.84,
      },
    ]);
  });

  it("continues transaction ids and balances from an existing ledger", () => {
    const result = applyTransactions(
      [
        {
          id: "tx-1",
          season: "2025/26",
          date: "2025-08-16",
          description: "Opening transaction",
          category: "other",
          amount: 10,
          balanceAfter: 10,
        },
      ],
      10,
      "2025/26",
      "2025-08-23",
      [{ description: "Advertising", category: "advertising", amount: 0.8 }],
    );

    expect(result.transactions).toHaveLength(2);
    expect(result.transactions[1].id).toBe("tx-2");
    expect(result.transactions[1].balanceAfter).toBe(10.8);
  });
});

describe("applyMatchdayFinance", () => {
  it("creates one matchday ledger batch and does not repeat it for the same date", () => {
    const input = {
      clubId: seedPlayers[0].clubId,
      economy: {
        budget: 10,
        stadiumCapacity: 1000,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
      players: seedPlayers,
      coach: seedCoaches[0],
      scouts: seedScouts,
      season: "2025/26",
      currentDate: "2025-08-16",
      transactions: [],
    };

    const first = applyMatchdayFinance(input, true);
    const second = applyMatchdayFinance(
      { ...input, economy: first.economy, transactions: first.transactions },
      true,
    );

    expect(
      first.transactions.map((transaction) => transaction.category),
    ).toEqual(["tickets", "advertising", "wages"]);
    expect(first.economy.budget).toBe(first.transactions[2].balanceAfter);
    expect(second.economy).toEqual(first.economy);
    expect(second.transactions).toEqual(first.transactions);
  });

  it("includes scout salaries in the weekly wage cost", () => {
    const result = applyMatchdayFinance(
      {
        clubId: seedPlayers[0].clubId,
        economy: {
          budget: 10,
          stadiumCapacity: 1000,
          ticketPrice: 32,
          advertisingRevenue: 0.8,
          loans: [],
        },
        players: seedPlayers.filter(
          (player) => player.clubId !== seedPlayers[0].clubId,
        ),
        coach: { ...seedCoaches[0], salary: 1.04 },
        scouts: [
          {
            id: "scout",
            name: "Test Scout",
            level: 3,
            assignedLeague: "England",
            salary: 0.52,
          },
        ],
        season: "2025/26",
        currentDate: "2025-08-16",
        transactions: [],
      },
      false,
    );

    expect(
      result.transactions.find(
        (transaction) => transaction.category === "wages",
      ),
    ).toMatchObject({ amount: -0.03 });
  });

  describe("elastic demand: ticket price affects attendance", () => {
    const baseInput = {
      clubId: seedPlayers[0].clubId,
      economy: {
        budget: 10,
        stadiumCapacity: 1000,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
      players: seedPlayers,
      coach: seedCoaches[0],
      scouts: seedScouts,
      season: "2025/26",
      currentDate: "2025-08-16",
      transactions: [],
    };

    it("at base ticketPrice 32, attendance rate is 78%", () => {
      const result = applyMatchdayFinance({ ...baseInput }, true);
      const ticketTx = result.transactions.find(
        (t) => t.category === "tickets",
      );
      expect(ticketTx).toBeDefined();
      // capacity 1000 * 0.78 = 780, income = 780 * 32 / 1_000_000 = 0.02496 -> rounded 0.02
      expect(ticketTx!.amount).toBe(0.02);
    });

    it("lower ticket price increases attendance", () => {
      const cheap = {
        ...baseInput,
        economy: { ...baseInput.economy, ticketPrice: 10 },
      };
      const result = applyMatchdayFinance({ ...cheap }, true);
      const ticketTx = result.transactions.find(
        (t) => t.category === "tickets",
      );
      // attendanceRate = 0.78 - 0.005*(10-32) = 0.89 -> 890 -> income 890*10/1e6=0.0089 -> 0.01
      expect(ticketTx!.amount).toBe(0.01);
    });

    it("higher ticket price decreases attendance rate", () => {
      const expensive = {
        ...baseInput,
        economy: { ...baseInput.economy, ticketPrice: 60 },
      };
      const result = applyMatchdayFinance({ ...expensive }, true);
      const ticketTx = result.transactions.find(
        (t) => t.category === "tickets",
      );
      // attendanceRate = 0.78 - 0.005*(60-32) = 0.64 -> 640 -> income 640*60/1e6=0.0384 -> 0.04
      expect(ticketTx!.amount).toBe(0.04);
    });

    it("attendance is clamped to capacity when price is zero", () => {
      const free = {
        ...baseInput,
        economy: { ...baseInput.economy, ticketPrice: 0 },
      };
      const result = applyMatchdayFinance({ ...free }, true);
      const ticketTx = result.transactions.find(
        (t) => t.category === "tickets",
      );
      expect(ticketTx!.amount).toBe(0);
    });

    it("attendance never goes negative at very high prices", () => {
      const veryExpensive = {
        ...baseInput,
        economy: { ...baseInput.economy, ticketPrice: 500 },
      };
      const result = applyMatchdayFinance({ ...veryExpensive }, true);
      const ticketTx = result.transactions.find(
        (t) => t.category === "tickets",
      );
      expect(ticketTx!.amount).toBe(0);
    });
  });
});
