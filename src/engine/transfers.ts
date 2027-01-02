import type {
  CareerSave,
  Club,
  Coach,
  CoachOffer,
  Player,
  TransferHistoryRecord,
  TransferOffer,
  TransferOfferStatus,
} from "../types";
import { applyTransactions, type FinanceEntry } from "./finance";
import { rebuildStartingXI } from "./formations";
import { isTransferWindowOpen } from "./transferWindow";
import { transferStrictnessMultiplier } from "./difficulty";
import type { TransferStrictness } from "../types";

export const MINIMUM_SQUAD_SIZE = 11;
export const MAX_SQUAD_SIZE = 26;

const roundMoney = (value: number): number => Math.round(value * 10) / 10;

export function squadCount(players: Player[], clubId: string): number {
  return players.filter((player) => player.clubId === clubId).length;
}

export function loanFee(player: Player, durationMonths = 6): number {
  return roundMoney((player.salary * durationMonths) / 12);
}

export function loanUntilDate(
  currentDate: string,
  durationMonths: number,
): string {
  const date = new Date(`${currentDate}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + durationMonths);
  return date.toISOString().slice(0, 10);
}

export function isActiveOffer(offer: TransferOffer): boolean {
  return offer.status === "pending" || offer.status === "countered";
}

function agreedAmount(offer: TransferOffer): number {
  return offer.status === "countered" && offer.counterAmount != null
    ? offer.counterAmount
    : offer.amount;
}

function evaluateOutgoingApproach(
  offer: TransferOffer,
  players: Player[],
  clubs: Club[],
  strictnessSetting: TransferStrictness = "Balanced",
): { status: TransferOfferStatus; counterAmount?: number } {
  const player = players.find((item) => item.id === offer.playerId);
  const buyer = clubs.find((club) => club.id === offer.fromClubId);
  const seller = clubs.find((club) => club.id === offer.toClubId);
  if (!player || !buyer || !seller) return { status: "rejected" };
  if (squadCount(players, seller.id) <= MINIMUM_SQUAD_SIZE)
    return { status: "rejected" };
  if (squadCount(players, buyer.id) >= MAX_SQUAD_SIZE)
    return { status: "rejected" };

  const base =
    offer.type === "loan"
      ? loanFee(player, offer.durationMonths || 6)
      : player.marketValue;
  const mult = transferStrictnessMultiplier(strictnessSetting);
  const asking = roundMoney(
    base * (player.level >= buyer.level + 4 ? 1.2 : 1) * mult,
  );
  if (offer.amount >= asking) return { status: "accepted" };
  if (offer.amount >= asking * 0.8 && (offer.negotiationRound ?? 0) < 2)
    return { status: "countered", counterAmount: asking };
  return { status: "rejected" };
}

function evaluateIncomingCounter(
  offer: TransferOffer,
  players: Player[],
  clubs: Club[],
): { status: TransferOfferStatus } {
  const player = players.find((item) => item.id === offer.playerId);
  const buyer = clubs.find((club) => club.id === offer.fromClubId);
  if (!player || !buyer) return { status: "rejected" };
  if (squadCount(players, offer.toClubId) >= MAX_SQUAD_SIZE)
    return { status: "rejected" };
  const ceiling = roundMoney(
    (offer.type === "loan"
      ? loanFee(player, offer.durationMonths || 6)
      : player.marketValue) * 1.25,
  );
  return offer.counterAmount != null &&
    offer.counterAmount <= Math.min(ceiling, buyer.budget)
    ? { status: "accepted" }
    : { status: "rejected" };
}

function applyAcceptedOffer(
  save: CareerSave,
  offer: TransferOffer,
  clubs: Club[],
): CareerSave {
  const player = save.players.find((item) => item.id === offer.playerId);
  if (!player) return save;
  const incoming = offer.direction === "incoming";
  const amount = offer.amount;
  const category = offer.type === "loan" ? "loan" : "transfer";
  const entry: FinanceEntry = {
    description: `${incoming ? (offer.type === "loan" ? "Loan income" : "Transfer sale") : offer.type === "loan" ? "Loan fee" : "Transfer purchase"}: ${player.name}`,
    category,
    amount: incoming ? amount : -amount,
  };
  const finance = applyTransactions(
    save.transactions,
    save.economy.budget,
    save.season,
    save.currentDate,
    [entry],
  );
  const loanUntil =
    offer.type === "loan"
      ? loanUntilDate(save.currentDate, offer.durationMonths || 6)
      : undefined;
  const updatedPlayers = save.players.map((item) =>
    item.id === player.id
      ? {
          ...item,
          clubId: offer.fromClubId,
          loanedFromClubId: offer.type === "loan" ? offer.toClubId : undefined,
          loanUntil,
        }
      : item,
  );
  const startingXI =
    offer.toClubId === save.clubId
      ? rebuildStartingXI(
          updatedPlayers,
          save.clubId,
          save.formation,
          save.startingXI,
        )
      : save.startingXI;
  const historyEntry: TransferHistoryRecord = {
    season: save.season,
    date: save.currentDate,
    playerId: player.id,
    playerName: player.name,
    fromClubId: offer.toClubId,
    toClubId: offer.fromClubId,
    amount,
    type: offer.type,
  };
  return {
    ...save,
    economy: { ...save.economy, budget: finance.balance },
    transactions: finance.transactions,
    offers: save.offers.map((item) =>
      item.id !== offer.id && item.playerId === player.id && isActiveOffer(item)
        ? { ...item, status: "rejected" }
        : item,
    ),
    players: updatedPlayers,
    startingXI,
    transferHistory: [...save.transferHistory, historyEntry],
  };
}

function canCompleteManagedAcceptance(
  save: CareerSave,
  offer: TransferOffer,
  clubs: Club[],
): string | null {
  const incoming = offer.direction === "incoming";
  if (!isTransferWindowOpen(save.currentDate))
    return "The transfer window is currently closed.";
  if (!incoming && save.economy.budget < offer.amount)
    return "The club cannot afford this fee.";
  if (squadCount(save.players, save.clubId) <= MINIMUM_SQUAD_SIZE)
    return "Your club must keep at least 11 first-team players.";
  if (incoming && squadCount(save.players, save.clubId) >= MAX_SQUAD_SIZE)
    return `Your club has reached the maximum squad size of ${MAX_SQUAD_SIZE}.`;
  if (
    !incoming &&
    squadCount(save.players, offer.toClubId) <= MINIMUM_SQUAD_SIZE &&
    clubs.some((club) => club.id === offer.toClubId)
  )
    return "The selling club must keep at least 11 first-team players.";
  return null;
}

export function submitApproach(
  save: CareerSave,
  player: Player,
  clubs: Club[],
  type: "transfer" | "loan",
): { save: CareerSave; outcome?: TransferOfferStatus; error?: string } {
  if (!isTransferWindowOpen(save.currentDate))
    return { save, error: "The transfer window is currently closed." };
  const isIncoming = player.clubId !== save.clubId;
  if (isIncoming && squadCount(save.players, save.clubId) >= MAX_SQUAD_SIZE)
    return {
      save,
      error: `Your club has reached the maximum squad size of ${MAX_SQUAD_SIZE}.`,
    };
  if (
    save.offers.some(
      (offer) => offer.playerId === player.id && isActiveOffer(offer),
    )
  )
    return { save, error: `${player.name} already has an active offer.` };
  const durationMonths = type === "loan" ? 6 : undefined;
  const amount = type === "loan" ? loanFee(player) : player.marketValue;
  if (isIncoming && save.economy.budget < amount)
    return {
      save,
      error: `The club cannot afford this ${type === "loan" ? "loan fee" : "transfer offer"}.`,
    };
  const offer: TransferOffer = {
    id: `${save.id}-${player.id}-${type}-${Date.now()}`,
    playerId: player.id,
    fromClubId: save.clubId,
    toClubId: player.clubId,
    amount,
    status: "pending",
    createdAt: new Date().toISOString(),
    type,
    direction: "outgoing",
    durationMonths,
    negotiationRound: 0,
  };
  return {
    save: resolveOffers({ ...save, offers: [...save.offers, offer] }, clubs, [
      offer.id,
    ]),
  };
}

export function respondToOffer(
  save: CareerSave,
  offer: TransferOffer,
  status: TransferOfferStatus,
  clubs: Club[],
  counterAmount?: number,
): { save: CareerSave; error?: string } {
  if (!isActiveOffer(offer))
    return { save, error: "This offer has already been resolved." };
  const incoming = offer.direction === "incoming";
  if (status === "countered") {
    if (
      counterAmount == null ||
      !Number.isFinite(counterAmount) ||
      counterAmount <= 0
    )
      return { save, error: "Enter a valid counter-offer amount." };
    if (incoming && offer.status !== "pending")
      return { save, error: "This offer cannot be countered again." };
    if (!incoming && offer.status !== "countered")
      return { save, error: "This offer cannot be countered." };
    const updated: TransferOffer = incoming
      ? {
          ...offer,
          status: "countered",
          counterAmount: roundMoney(counterAmount),
        }
      : {
          ...offer,
          status: "pending",
          amount: roundMoney(counterAmount),
          counterAmount: undefined,
          negotiationRound: (offer.negotiationRound ?? 0) + 1,
        };
    return {
      save: {
        ...save,
        offers: save.offers.map((item) =>
          item.id === offer.id ? updated : item,
        ),
      },
    };
  }

  if (status === "accepted") {
    const error = canCompleteManagedAcceptance(save, offer, clubs);
    if (error) return { save, error };
    const accepted: TransferOffer = {
      ...offer,
      status: "accepted",
      amount: agreedAmount(offer),
    };
    let updated = {
      ...save,
      offers: save.offers.map((item) =>
        item.id === offer.id ? accepted : item,
      ),
    };
    updated = applyAcceptedOffer(updated, accepted, clubs);
    return { save: updated };
  }

  return {
    save: {
      ...save,
      offers: save.offers.map((item) =>
        item.id === offer.id ? { ...item, status: "rejected" } : item,
      ),
    },
  };
}

export function resolveOffers(
  save: CareerSave,
  clubs: Club[],
  offerIds?: string[],
): CareerSave {
  let current = save;
  const targetIds = offerIds || current.offers.map((offer) => offer.id);
  for (const offerId of targetIds) {
    const offer = current.offers.find((item) => item.id === offerId);
    if (!offer || !isActiveOffer(offer)) continue;
    if (offer.direction === "outgoing" && offer.status === "pending") {
      const decision = evaluateOutgoingApproach(
        offer,
        current.players,
        clubs,
        current.transferStrictness,
      );
      const updated: TransferOffer = { ...offer, ...decision };
      current = {
        ...current,
        offers: current.offers.map((item) =>
          item.id === offer.id ? updated : item,
        ),
      };
      if (decision.status === "accepted") {
        const error = canCompleteManagedAcceptance(current, updated, clubs);
        if (error) {
          current = {
            ...current,
            offers: current.offers.map((item) =>
              item.id === offer.id
                ? {
                    ...item,
                    status: "rejected",
                    amount: offer.amount,
                    counterAmount: undefined,
                  }
                : item,
            ),
          };
        } else {
          current = applyAcceptedOffer(current, updated, clubs);
        }
      }
    } else if (offer.direction === "incoming" && offer.status === "countered") {
      const decision = evaluateIncomingCounter(offer, current.players, clubs);
      const updated: TransferOffer = { ...offer, ...decision };
      current = {
        ...current,
        offers: current.offers.map((item) =>
          item.id === offer.id ? updated : item,
        ),
      };
      if (decision.status === "accepted") {
        const accepted = {
          ...updated,
          amount: updated.counterAmount ?? updated.amount,
        };
        current = applyAcceptedOffer(current, accepted, clubs);
      }
    }
  }
  return current;
}

export function releasePlayer(
  save: CareerSave,
  playerId: string,
): { save: CareerSave; error?: string } {
  const player = save.players.find((item) => item.id === playerId);
  if (!player) return { save, error: "This player is no longer at the club." };
  if (player.clubId !== save.clubId)
    return { save, error: "Only your own players can be released." };
  if (squadCount(save.players, save.clubId) <= MINIMUM_SQUAD_SIZE)
    return {
      save,
      error: "Your club must keep at least 11 first-team players.",
    };
  const players = save.players.filter((item) => item.id !== playerId);
  return {
    save: {
      ...save,
      players,
      startingXI: rebuildStartingXI(
        players,
        save.clubId,
        save.formation,
        save.startingXI,
      ),
    },
  };
}

export function generateIncomingOffers(
  save: CareerSave,
  clubs: Club[],
): TransferOffer[] {
  if (!isTransferWindowOpen(save.currentDate)) return [];
  const activeOffers = save.offers.filter(isActiveOffer).length;
  if (activeOffers >= 3) return [];
  const candidates = save.players
    .filter(
      (player) =>
        player.clubId === save.clubId &&
        player.position !== "GK" &&
        !player.loanedFromClubId,
    )
    .filter(
      (player) =>
        !save.offers.some(
          (offer) => offer.playerId === player.id && isActiveOffer(offer),
        ),
    )
    .sort(
      (first, second) =>
        Number(Boolean(second.transferListing)) -
          Number(Boolean(first.transferListing)) || second.level - first.level,
    );
  const player =
    candidates[save.currentMatchday % Math.max(1, candidates.length)];
  if (!player) return [];

  const isLoan =
    player.transferListing === "loan"
      ? true
      : player.transferListing === "sale"
        ? false
        : save.currentMatchday % 3 === 0;
  const buyers = clubs.filter(
    (club) =>
      club.id !== save.clubId &&
      squadCount(save.players, club.id) > MINIMUM_SQUAD_SIZE &&
      squadCount(save.players, club.id) < MAX_SQUAD_SIZE &&
      (isLoan || club.budget >= player.marketValue * 0.9),
  );
  if (buyers.length === 0) return [];
  const buyer = buyers[save.currentMatchday % buyers.length];
  const durationMonths = isLoan ? 6 : undefined;
  const amount = isLoan
    ? roundMoney(loanFee(player, durationMonths) * 1.2)
    : roundMoney(player.marketValue * (1 + (save.currentMatchday % 3) * 0.05));
  return [
    {
      id: `${save.id}-${player.id}-${isLoan ? "loan" : "transfer"}-${Date.now()}`,
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: save.clubId,
      amount,
      status: "pending",
      createdAt: new Date().toISOString(),
      type: isLoan ? "loan" : "transfer",
      direction: "incoming",
      durationMonths,
    },
  ];
}

export function generateExternalCoachOffers(
  save: CareerSave,
  clubs: Club[],
): CoachOffer[] {
  if (!isTransferWindowOpen(save.currentDate)) return [];
  const strongRun =
    save.leagueTable.find(
      (row) => row.club === clubs.find((c) => c.id === save.clubId)?.name,
    )?.points ?? 0;
  const played = save.currentMatchday;
  if (played < 4 || strongRun / Math.max(1, played) < 1.5) return [];
  if (save.coachOffers.some((offer) => offer.status === "pending")) return [];
  const targetClub = clubs.find(
    (club) =>
      club.id !== save.clubId &&
      club.level > (clubs.find((c) => c.id === save.clubId)?.level ?? 0) + 3,
  );
  if (!targetClub) return [];
  const fee = roundMoney(save.coach.salary * 2.5);
  return [
    {
      id: `${save.id}-coach-offer-${Date.now()}`,
      coachId: save.coach.id,
      clubFrom: save.clubId,
      clubTo: targetClub.id,
      offerType: "hire",
      amount: fee,
      status: "pending",
      createdAt: new Date().toISOString(),
      generatedAt: new Date().toISOString(),
      reason: `${targetClub.name} have approached ${save.coach.name} after a strong run of results.`,
    },
  ];
}

export function applyAcceptedCoachOffer(
  save: CareerSave,
  offer: CoachOffer,
  clubs: Club[],
): CareerSave {
  const historyEntry = {
    season: save.season,
    date: save.currentDate,
    coachName: save.coach.name,
    action: "appointed" as const,
    fee: offer.amount,
  };
  const nextCoach: Coach = {
    ...save.coach,
    id: `${save.coach.id}-${offer.clubTo}`,
  };
  const target = clubs.find((club) => club.id === offer.clubTo);
  const finance = applyTransactions(
    save.transactions,
    save.economy.budget,
    save.season,
    save.currentDate,
    [
      {
        description: `Coach hire fee from ${target?.name || "another club"}`,
        category: "coach",
        amount: offer.amount,
      },
    ],
  );
  return {
    ...save,
    coach: nextCoach,
    coachOffers: save.coachOffers.map((item) =>
      item.id === offer.id ? { ...item, status: "accepted" } : item,
    ),
    coachHistory: [...save.coachHistory, historyEntry],
    transactions: finance.transactions,
    economy: { ...save.economy, budget: finance.balance },
  };
}

export function expireCoachOffers(save: CareerSave): CoachOffer[] {
  return save.coachOffers.map((offer) =>
    offer.status === "pending" ? { ...offer, status: "expired" } : offer,
  );
}
