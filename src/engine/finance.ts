import type {
  CareerSave,
  FinanceCategory,
  FinanceTransaction,
  SponsorContract,
  SponsorTier,
  ClubEconomy,
} from "../types";

const sponsorBrands: Record<SponsorTier, string[]> = {
  Huge: [
    "Orbit Rail",
    "Vantage Air",
    "Helios Energy",
    "Meridian Global",
  ],
  Big: [
    "Beacon Foods",
    "Apex Motors",
    "Northstar Telecom",
    "Kestrel Bank",
  ],
  Mid: [
    "Peak Audio",
    "Clearwater Brewing",
    "Harbor Logistics",
    "Atlas Apparel",
  ],
  Small: [
    "Crown Print",
    "Copper Kettle Coffee",
    "Meadowline News",
    "Brightside Bakery",
  ],
};

const tierFactors: Record<SponsorTier, number> = {
  Huge: 1.6,
  Big: 1.2,
  Mid: 0.9,
  Small: 0.65,
};

const placementFactors: Record<SponsorContract["placement"], number> = {
  Shirt: 0.6,
  "Stadium boards": 0.4,
  Matchday: 0.2,
};

export function sponsorTierForLevel(level: number): SponsorTier {
  if (level >= 75) return "Huge";
  if (level >= 62) return "Big";
  if (level >= 52) return "Mid";
  return "Small";
}

export function seasonOffset(season?: string): number {
  const match = season?.match(/^(\d{4})/);
  return match ? Number(match[1]) - 2025 : 0;
}

export function sponsorOffers(
  level: number,
  season?: string,
): SponsorContract[] {
  const tier = sponsorTierForLevel(level);
  const brands = sponsorBrands[tier];
  const offset = seasonOffset(season);
  const placements: SponsorContract["placement"][] = [
    "Shirt",
    "Stadium boards",
    "Matchday",
  ];
  return placements.map((placement, index) => ({
    company: brands[(Math.round(level) + offset * 3 + index) % brands.length],
    placement,
    payment:
      Math.round(level * placementFactors[placement] * tierFactors[tier] * 100) /
      100,
    tier,
  }));
}

export function signSponsor(
  economy: ClubEconomy,
  offer: SponsorContract,
): ClubEconomy {
  const sponsors = economy.sponsors ?? [];
  if (sponsors.some((contract) => contract.placement === offer.placement))
    return economy;
  return { ...economy, sponsors: [...sponsors, offer] };
}

export function advertisingEntries(economy: ClubEconomy): FinanceEntry[] {
  const localIncome = economy.advertisingRevenue ?? 0.8;
  return [
    ...(localIncome > 0
      ? [
          {
            description: "Local advertising",
            category: "advertising" as const,
            amount: localIncome,
          },
        ]
      : []),
    ...(economy.sponsors ?? []).map((contract) => ({
      description: `${contract.company} · ${contract.placement} sponsorship`,
      category: "advertising" as const,
      amount: contract.payment,
    })),
  ];
}

export interface FinanceEntry {
  description: string;
  category: FinanceCategory;
  amount: number;
}

export interface FinanceResult {
  transactions: FinanceTransaction[];
  balance: number;
}

type MatchdayFinanceInput = Pick<
  CareerSave,
  | "clubId"
  | "economy"
  | "players"
  | "coach"
  | "scouts"
  | "season"
  | "currentDate"
  | "transactions"
>;
type MatchdayFinanceResult = Pick<CareerSave, "economy" | "transactions">;

export function applyTransactions(
  transactions: FinanceTransaction[],
  previousBalance: number,
  season: string,
  date: string,
  entries: FinanceEntry[],
): FinanceResult {
  let balance = previousBalance;
  const created = entries.map((entry, index) => {
    balance = Math.round((balance + entry.amount) * 100) / 100;
    const amount = Math.round(entry.amount * 100) / 100;
    return {
      id: `tx-${transactions.length + index + 1}`,
      season,
      date,
      description: entry.description,
      category: entry.category,
      amount,
      balanceAfter: balance,
    };
  });
  return { transactions: [...transactions, ...created], balance };
}

export function hasMatchdayFinance(
  transactions: FinanceTransaction[],
  date: string,
): boolean {
  return transactions.some(
    (transaction) =>
      transaction.date === date &&
      ["tickets", "advertising", "wages"].includes(transaction.category),
  );
}

export function applyMatchdayFinance(
  save: MatchdayFinanceInput,
  hasManagedMatch: boolean,
  midweek = false,
): MatchdayFinanceResult {
  if (hasMatchdayFinance(save.transactions, save.currentDate)) {
    return { economy: save.economy, transactions: save.transactions };
  }

  const basePrice = 32;
  const baseAttendanceRate = 0.78;
  const priceElasticity = 0.005;
  const attendanceRate = Math.max(
    0,
    Math.min(
      1,
      baseAttendanceRate - priceElasticity * (save.economy.ticketPrice - basePrice),
    ),
  );
  const attendance = Math.round(save.economy.stadiumCapacity * attendanceRate);
  const ticketIncome = (attendance * save.economy.ticketPrice) / 1000000;
  const wageCost =
    (save.players
      .filter((player) => player.clubId === save.clubId)
      .reduce((total, player) => total + player.salary, 0) +
      save.coach.salary +
      save.scouts.reduce((total, scout) => total + scout.salary, 0)) /
    52;
  const financeEntries: FinanceEntry[] = [
    ...(hasManagedMatch
      ? [
          {
            description: "Matchday ticket income",
            category: "tickets" as const,
            amount: Math.round(ticketIncome * 100) / 100,
          },
        ]
      : []),
    ...advertisingEntries(save.economy),
    {
      description: "Weekly player, coach, and scout wages",
      category: "wages" as const,
      amount: -Math.round(wageCost * 100) / 100,
    },
  ];
  const finance = applyTransactions(
    save.transactions,
    save.economy.budget,
    save.season,
    save.currentDate,
    midweek
      ? financeEntries.filter((entry) => entry.category === "tickets")
      : financeEntries,
  );
  return {
    economy: { ...save.economy, budget: finance.balance },
    transactions: finance.transactions,
  };
}
