import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import "./styles.css";
import { clubs } from "./data/clubs";
import { getSeedLeagueTable } from "./data/league";
import { currentClubName } from "./data/clubMigration";
import {
  createCareer,
  listSaves,
  normalizeCareerSave,
  saveCareers,
  saveCareersFast,
  SAVES_STORAGE_KEY,
} from "./data/saves";
import { advanceMatchday } from "./engine/season";
import { createCupBracket } from "./engine/cup";
import { DashboardPage } from "./pages/DashboardPage";
import { HomePage } from "./pages/HomePage";
import { seedScouts } from "./data/scouts";
import { seedCoaches } from "./data/coaches";
import { seedPlayers } from "./data/players";
import { generateLeagueFixtures } from "./engine/fixtureGenerator";
import { refreshBoard } from "./engine/board";
import { createBoardObjectives } from "./engine/board";
import { promoteYouthPlayer } from "./engine/youth";
import { normalizeScoutLeague } from "./engine/scouting";
import {
  autoPickStartingXI,
  canAddPlayerToStartingXI,
  canRemovePlayerFromStartingXI,
  rebuildStartingXI,
  replaceStartingSlot,
} from "./engine/formations";
import { applyTransactions } from "./engine/finance";
import { createLoan, applyLoanRepayment } from "./engine/loans";
import {
  applyAcceptedCoachOffer,
  generateIncomingOffers,
  generateExternalCoachOffers,
  MAX_SQUAD_SIZE,
  releasePlayer as releasePlayerEngine,
  squadCount,
  resolveOffers,
  respondToOffer as resolveTransferResponse,
  submitApproach,
} from "./engine/transfers";
import type {
  CareerSave,
  Club,
  ClubEconomy,
  Coach,
  CoachOffer,
  FinanceCategory,
  Formation,
  LeagueRow,
  MatchResult,
  Player,
  PlayerPosition,
  Scout,
  TacticalStyle,
  TrainingIntensity,
  TransferOffer,
  TransferOfferStatus,
  YouthPlayer,
  GameDifficulty,
  TransferStrictness,
} from "./types";

let persistTimer: number | undefined;
let saveWorker: Worker | undefined;
let pendingSavesForFlush: CareerSave[] | undefined;
let lastSavesForFlush: CareerSave[] | undefined;

function persistSaves(next: CareerSave[]): void {
  lastSavesForFlush = next;
  pendingSavesForFlush = next;
  if (persistTimer !== undefined) {
    window.clearTimeout(persistTimer);
  }
  persistTimer = window.setTimeout(() => {
    persistTimer = undefined;
    pendingSavesForFlush = undefined;
    try {
      if (!saveWorker) {
        saveWorker = new Worker(
          new URL("./data/saveWorker.ts", import.meta.url),
          { type: "module" },
        );
        saveWorker.onmessage = (event: MessageEvent<string>) => {
          localStorage.setItem(SAVES_STORAGE_KEY, event.data);
        };
      }
      saveWorker.postMessage(next);
    } catch {
      saveCareers(next);
      lastSavesForFlush = undefined;
    }
  }, 400);
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    if (lastSavesForFlush) {
      if (persistTimer !== undefined) window.clearTimeout(persistTimer);
      saveCareersFast(lastSavesForFlush);
      lastSavesForFlush = undefined;
      pendingSavesForFlush = undefined;
    }
  });
}

function getCareerClubs(save: CareerSave): Club[] {
  return clubs.map((club) => ({
    ...club,
    division: save.clubDivisions?.[club.id] ?? club.division,
    level: save.clubLevels?.[club.id] ?? club.level,
  }));
}

function recordClubTransaction(
  save: CareerSave,
  description: string,
  category: FinanceCategory,
  amount: number,
): CareerSave {
  const finance = applyTransactions(
    save.transactions,
    save.economy.budget,
    save.season,
    save.currentDate,
    [{ description, category, amount }],
  );
  return {
    ...save,
    economy: { ...save.economy, budget: finance.balance },
    transactions: finance.transactions,
  };
}

function App(): JSX.Element {
  const [saves, setSaves] = useState<CareerSave[]>(listSaves);
  const [manager, setManager] = useState<string>("");
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0].id);
  const [selectedCountry, setSelectedCountry] = useState<string>("all");
  const [saveName, setSaveName] = useState<string>("");
  const [toast, setToast] = useState<string>("");
  const club = clubs.find((item) => item.id === selectedClubId) || clubs[0];
  const clubTable = useMemo(
    () => getSeedLeagueTable(club.country),
    [club.country],
  );
  const navigate = useNavigate();

  const notify = (message: string): void => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };
  const createSave = (): void => {
    if (!manager.trim() || !saveName.trim())
      return notify("Add your manager name and a save name first.");
    const item = createCareer({
      name: saveName,
      manager,
      clubId: club.id,
      leagueTable: getSeedLeagueTable(club.country),
      cupMatches: createCupBracket(clubs),
      economy: {
        budget: club.budget,
        stadiumCapacity: club.capacity,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
      scouts: seedScouts,
      coach: seedCoaches[0],
      fixtures: generateLeagueFixtures(clubs),
      players: seedPlayers,
    });
    const next = [item, ...saves];
    setSaves(next);
    persistSaves(next);
    navigate(`/career/${item.id}`);
  };
  const openSave = (item: CareerSave): void => {
    setSelectedClubId(item.clubId);
    navigate(`/career/${item.id}`);
  };
  const deleteSave = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (
      !save ||
      !window.confirm(`Delete "${save.name}"? This cannot be undone.`)
    )
      return;
    const next = saves.filter((item) => item.id !== saveId);
    setSaves(next);
    persistSaves(next);
    notify("Career save deleted.");
  };
  const submitApproachFor = (
    saveId: string,
    player: Player,
    type: "transfer" | "loan",
  ): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const result = submitApproach(save, player, clubs, type);
    if (result.error) return notify(result.error);
    const outcome = result.save.offers
      .filter(
        (offer) =>
          offer.playerId === player.id &&
          (offer.status === "countered" ||
            offer.status === "rejected" ||
            offer.status === "accepted"),
      )
      .pop();
    const status = outcome?.status;
    notify(
      `${player.name}: ${type === "loan" ? "loan " : ""}${status === "accepted" ? (type === "loan" ? "accepted" : "approach accepted") : status === "countered" ? `counter-offer of £${outcome?.counterAmount}m` : status === "rejected" ? "declined" : "approach sent"}.`,
    );
    const next = saves.map((item) => (item.id === saveId ? result.save : item));
    setSaves(next);
    persistSaves(next);
  };
  const submitOffer = (saveId: string, player: Player): void =>
    submitApproachFor(saveId, player, "transfer");
  const submitLoan = (saveId: string, player: Player): void =>
    submitApproachFor(saveId, player, "loan");
  const renewContract = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const signingBonus = Math.round(player.salary * 0.75 * 10) / 10;
    if (save.economy.budget < signingBonus)
      return notify("The club cannot afford this renewal bonus.");
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...recordClubTransaction(
              item,
              `Contract renewal bonus: ${player.name}`,
              "renewal",
              -signingBonus,
            ),
            players: item.players.map((current) =>
              current.id === player.id
                ? {
                    ...current,
                    salary: Math.round(current.salary * 1.1 * 10) / 10,
                    contractYearsRemaining: 3,
                  }
                : current,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${player.name} renewed for three seasons.`);
  };
  const updateTraining = (
    saveId: string,
    trainingIntensity: TrainingIntensity,
  ): void => {
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, trainingIntensity } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${trainingIntensity} training selected.`);
  };
  const updateTactic = (saveId: string, tacticalStyle: TacticalStyle): void => {
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, tacticalStyle } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${tacticalStyle} tactic selected.`);
  };
  const hireCoach = (saveId: string, coach: import("./types").Coach): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const fee = Math.round(coach.salary * 0.75 * 10) / 10;
    if (save.economy.budget < fee)
      return notify("The club cannot afford this coaching appointment.");
    const historyEntry: import("./types").CoachHistoryRecord = {
      season: save.season,
      date: save.currentDate,
      coachName: coach.name,
      action: "appointed",
      fee,
    };
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...recordClubTransaction(
              item,
              `Coach appointment fee: ${coach.name}`,
              "coach",
              -fee,
            ),
            coach,
            coachHistory: [...item.coachHistory, historyEntry],
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${coach.name} appointed as head coach.`);
  };
  const acceptExternalCoachOffer = (saveId: string, offer: CoachOffer): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const careerClubs = getCareerClubs(save);
    const updated = applyAcceptedCoachOffer(save, offer, careerClubs);
    const next = saves.map((item) => (item.id === saveId ? updated : item));
    setSaves(next);
    persistSaves(next);
    notify(`${save.coach.name} accepted the offer.`);
  };
  const declineExternalCoachOffer = (saveId: string, offer: CoachOffer): void => {
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            coachOffers: item.coachOffers.map((o) =>
              o.id === offer.id ? { ...o, status: "rejected" as const } : o,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify("Coach offer declined.");
  };
  const updateDifficulty = (
    saveId: string,
    difficulty: GameDifficulty,
  ): void => {
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, difficulty } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`Difficulty set to ${difficulty}.`);
  };
  const updateTransferStrictness = (
    saveId: string,
    transferStrictness: TransferStrictness,
  ): void => {
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, transferStrictness } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`Transfer strictness set to ${transferStrictness}.`);
  };
  const updateStartingXI = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const selected = save.startingXI.includes(player.id);
    if (
      !selected &&
      !canAddPlayerToStartingXI(
        save.players,
        save.formation,
        save.startingXI,
        player,
      )
    )
      return notify(
        player.position === "GK"
          ? "The starting XI already has a goalkeeper."
          : "The starting XI is already full.",
      );
    if (
      selected &&
      !canRemovePlayerFromStartingXI(save.players, save.startingXI, player)
    )
      return notify("The starting XI must include a goalkeeper.");
    const startingXI = selected
      ? save.startingXI.filter((id) => id !== player.id)
      : [...save.startingXI, player.id];
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, startingXI } : item,
    );
    setSaves(next);
    persistSaves(next);
  };
  const suggestXI = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const startingXI = autoPickStartingXI(
      save.players,
      save.clubId,
      save.formation,
    );
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, startingXI } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify("Best available XI selected.");
  };
  const setTransferListing = (
    saveId: string,
    player: Player,
    listing: "sale" | "loan",
  ): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const transferListing =
      player.transferListing === listing ? undefined : listing;
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            players: item.players.map((candidate) =>
              candidate.id === player.id ? { ...candidate, transferListing } : candidate,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(
      transferListing
        ? `${player.name} listed for ${listing === "sale" ? "transfer" : "loan"}.`
        : `${player.name} removed from the transfer list.`,
    );
  };
  const releasePlayerFromSquad = (
    saveId: string,
    player: Player,
  ): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (
      !window.confirm(
        `Release ${player.name}? The contract will be terminated immediately.`,
      )
    )
      return;
    const result = releasePlayerEngine(save, player.id);
    if (result.error) return notify(result.error);
    const next = saves.map((item) =>
      item.id === saveId ? result.save : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${player.name} released from the club.`);
  };
  const assignStartingSlot = (
    saveId: string,
    position: PlayerPosition,
    playerId?: string,
  ): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const squad = save.players.filter(
      (player) => player.clubId === save.clubId,
    );
    const result = replaceStartingSlot(
      squad,
      save.formation,
      save.startingXI,
      position,
      playerId,
    );
    if (result.error || !result.startingXI)
      return notify(result.error || "Could not update the starting XI.");
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, startingXI: result.startingXI! } : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(
      playerId
        ? `Starting ${position} updated.`
        : `${position} slot left vacant.`,
    );
  };
  const updateFormation = (saveId: string, formation: Formation): void => {
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            formation,
            startingXI: rebuildStartingXI(
              item.players,
              item.clubId,
              formation,
              item.startingXI,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${formation} selected — starting XI rebuilt.`);
  };
  const promoteYouth = (saveId: string, youth: YouthPlayer): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (squadCount(save.players, save.clubId) >= MAX_SQUAD_SIZE)
      return notify(`Your club has reached the maximum squad size of ${MAX_SQUAD_SIZE}.`);
    const promoted = promoteYouthPlayer(youth, save.clubId);
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            players: [...item.players, promoted],
            youthAcademy: item.youthAcademy.filter(
              (candidate) => candidate.id !== youth.id,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${youth.name} promoted to the first team.`);
  };
  const respondToOffer = (
    saveId: string,
    offer: TransferOffer,
    status: TransferOfferStatus,
    counterAmount?: number,
  ): void => {
    const currentSave = saves.find((item) => item.id === saveId);
    if (!currentSave) return;
    const careerClubs = getCareerClubs(currentSave);
    const responded = resolveTransferResponse(
      currentSave,
      offer,
      status,
      careerClubs,
      counterAmount,
    );
    if (responded.error) return notify(responded.error);
    const result = {
      save:
        status === "countered"
          ? resolveOffers(responded.save, careerClubs, [offer.id])
          : responded.save,
    };
    const next = saves.map((item) => (item.id === saveId ? result.save : item));
    setSaves(next);
    persistSaves(next);
    const player = result.save.players.find(
      (item) => item.id === offer.playerId,
    );
    const resolvedOffer =
      status === "countered"
        ? result.save.offers.find((item) => item.id === offer.id)
        : undefined;
    notify(
      status === "countered"
        ? resolvedOffer?.status === "accepted"
          ? `Counter-offer accepted. ${resolvedOffer.amount}m deal agreed.`
          : resolvedOffer?.status === "countered"
            ? `${player?.name || "The club"} counter-offers £${resolvedOffer.counterAmount}m.`
            : resolvedOffer?.status === "rejected"
              ? "Counter-offer rejected."
              : `Counter-offer of £${counterAmount}m sent.`
        : status === "accepted"
          ? offer.direction === "incoming"
            ? "Sale agreed."
            : "Deal completed."
          : `Offer ${status}.`,
    );
  };
  const advanceDay = (saveId: string, manualResult?: MatchResult): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const careerClubs = getCareerClubs(save);
    const managedClub =
      careerClubs.find((club) => club.id === save.clubId) || careerClubs[0];
    const effectiveSave =
      save.leagueTable?.some((row) => currentClubName(row.club) === managedClub.name)
        ? save
        : { ...save, leagueTable: getSeedLeagueTable(managedClub.country) };
    const advanced = advanceMatchday(effectiveSave, careerClubs, manualResult);
    const refreshed = refreshBoard(advanced.save, managedClub);
    const nextManagedLevel =
      refreshed.clubLevels?.[managedClub.id] ?? managedClub.level;
    const evaluated = advanced.seasonEnded
      ? refreshBoard(
          {
            ...refreshed,
            boardConfidence: Math.max(50, refreshed.boardConfidence),
            boardObjectives: createBoardObjectives(nextManagedLevel),
          },
          managedClub,
        )
      : refreshed;
    const resolved = resolveOffers(evaluated, careerClubs);
    const incoming =
      !advanced.seasonEnded && !save.pendingCupRound
        ? generateIncomingOffers(resolved, careerClubs)
        : [];
    const coachOffers = generateExternalCoachOffers(resolved, careerClubs);
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...resolved,
            offers: [...resolved.offers, ...incoming],
            coachOffers: [...(resolved.coachOffers || []), ...coachOffers],
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(
      advanced.seasonEnded
        ? `${save.season} complete. Welcome to ${advanced.save.season}.`
        : `${save.pendingCupRound || `Matchday ${save.currentMatchday}`} completed. ${advanced.results.length} matches saved.`,
    );
  };
  const updateEconomy = (saveId: string, economy: ClubEconomy): void => {
    const next = saves.map((item) =>
      item.id === saveId ? { ...item, economy } : item,
    );
    setSaves(next);
    persistSaves(next);
  };

  const requestLoan = (saveId: string, amount: number, termWeeks: number, interestRatePercent: number): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const loan = createLoan(amount, termWeeks, interestRatePercent, save.currentDate);
    const updated = recordClubTransaction(
      { ...save, economy: { ...save.economy, loans: [...save.economy.loans, loan] } },
      `Loan received · £${amount}m at ${interestRatePercent}% p.a.`,
      "loan",
      amount,
    );
    const next = saves.map((item) => (item.id === saveId ? updated : item));
    setSaves(next);
    persistSaves(next);
    notify(`Loan of £${amount}m received over ${termWeeks} weeks.`);
  };

  const repayLoanHandler = (saveId: string, loanId: string, amount: number): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save || !save.economy.loans) return;
    const loan = save.economy.loans.find((l) => l.id === loanId);
    if (!loan) return;
    const { loan: updatedLoan, repayment } = applyLoanRepayment(loan, amount);
    const loans = updatedLoan
      ? save.economy.loans.map((l) => (l.id === loanId ? updatedLoan : l))
      : save.economy.loans.filter((l) => l.id !== loanId);
    const updated = recordClubTransaction(
      { ...save, economy: { ...save.economy, loans } },
      `Loan repayment · £${repayment}m`,
      "loan",
      -repayment,
    );
    const next = saves.map((item) => (item.id === saveId ? updated : item));
    setSaves(next);
    persistSaves(next);
    notify(`Loan repayment of £${repayment}m made.`);
  };

  const dismissBriefing = (saveId: string, briefingId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            dismissedBriefings: [...(item.dismissedBriefings || []), briefingId],
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`Briefing dismissed.`);
  };

  const upgradeStadium = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const cost =
      Math.round(((save.economy.stadiumCapacity * 0.15) / 1000) * 10) / 10;
    if (save.economy.budget < cost)
      return notify("The club cannot afford this stadium upgrade.");
    const transaction = recordClubTransaction(
      save,
      "Stadium capacity upgrade",
      "stadium",
      -cost,
    );
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...transaction,
            economy: {
              ...transaction.economy,
              stadiumCapacity: Math.round(save.economy.stadiumCapacity * 1.15),
            },
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify("Stadium capacity increased.");
  };
  const assignScout = (
    saveId: string,
    scoutId: string,
    league: string,
  ): void => {
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            scouts: item.scouts.map((scout) =>
              scout.id === scoutId
                ? {
                    ...scout,
                    assignedLeague: normalizeScoutLeague(league, clubs),
                  }
                : scout,
            ),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
  };
  const hireScout = (saveId: string, scout: Scout): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (save.scouts.length >= 5)
      return notify("The scouting department already has five scouts.");
    if (save.scouts.some((current) => current.id === scout.id))
      return notify("That scout already works for the club.");
    const appointmentFee = Math.round(scout.salary * 0.75 * 10) / 10;
    if (save.economy.budget < appointmentFee)
      return notify("The club cannot afford this scouting appointment.");
    const hiredScout = {
      ...scout,
      assignedLeague: normalizeScoutLeague(scout.assignedLeague, clubs),
    };
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...recordClubTransaction(
              item,
              `Scout appointment fee: ${scout.name}`,
              "scout",
              -appointmentFee,
            ),
            scouts: [...item.scouts, hiredScout],
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${scout.name} joined the scouting department.`);
  };
  const fireScout = (saveId: string, scoutId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    const scout = save?.scouts.find((item) => item.id === scoutId);
    if (!save || !scout) return;
    const severance = Math.round(scout.salary * 0.25 * 10) / 10;
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...recordClubTransaction(
              item,
              `Scout severance: ${scout.name}`,
              "scout",
              -severance,
            ),
            scouts: item.scouts.filter((current) => current.id !== scoutId),
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${scout.name} left the scouting department.`);
  };
  const ignoreScoutTarget = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (save.ignoredScoutTargetIds.includes(player.id))
      return notify(`${player.name} is already ignored.`);
    const next = saves.map((item) =>
      item.id === saveId
        ? {
            ...item,
            ignoredScoutTargetIds: [...item.ignoredScoutTargetIds, player.id],
          }
        : item,
    );
    setSaves(next);
    persistSaves(next);
    notify(`${player.name} removed from scouting reports.`);
  };
  const exportSaves = (): void => {
    const blob = new Blob([JSON.stringify(saves, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "fut-simulator-saves.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  const importSaves = (file: File): void => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result)) as Partial<CareerSave>[];
        if (!Array.isArray(imported)) throw new Error("Invalid save file");
        const normalized = imported.map(normalizeCareerSave);
        setSaves(normalized);
        persistSaves(normalized);
        notify(`${imported.length} career saves imported.`);
      } catch {
        notify("That save file could not be imported.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              clubs={clubs}
              saves={saves}
              manager={manager}
              saveName={saveName}
              selectedClubId={selectedClubId}
              onManagerChange={setManager}
              onSaveNameChange={setSaveName}
              onClubChange={setSelectedClubId}
              onCountryChange={setSelectedCountry}
              onCreateCareer={createSave}
              onOpenSave={openSave}
              onDeleteSave={deleteSave}
              onExportSaves={exportSaves}
              onImportSaves={importSaves}
            />
          }
        />
        <Route
          path="/career/:saveId"
          element={
            <CareerRoute
              saves={saves}
              clubs={clubs}
              table={clubTable}
              onHome={() => navigate("/")}
              onToast={notify}
              onApproach={submitOffer}
              onLoan={submitLoan}
              onRenew={renewContract}
              onTrainingChange={updateTraining}
              onTacticChange={updateTactic}
              onHireCoach={hireCoach}
              onToggleStarter={updateStartingXI}
              onAssignSlot={assignStartingSlot}
              onFormationChange={updateFormation}
              onSuggestXI={suggestXI}
              onSetTransferListing={setTransferListing}
              onRelease={releasePlayerFromSquad}
              onPromoteYouth={promoteYouth}
              onRespond={respondToOffer}
              onAdvance={advanceDay}
              onEconomyChange={updateEconomy}
              onUpgradeStadium={upgradeStadium}
              onRequestLoan={requestLoan}
              onRepayLoan={repayLoanHandler}
               onAssignScout={assignScout}
               onHireScout={hireScout}
               onFireScout={fireScout}
               onIgnoreScoutTarget={ignoreScoutTarget}
               onDifficultyChange={updateDifficulty}
               onTransferStrictnessChange={updateTransferStrictness}
               onAcceptExternalCoachOffer={acceptExternalCoachOffer}
               onDeclineExternalCoachOffer={declineExternalCoachOffer}
               onDismissBriefing={dismissBriefing}
             />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

interface CareerRouteProps {
  saves: CareerSave[];
  clubs: typeof clubs;
  table: LeagueRow[];
  onHome: () => void;
  onToast: (message: string) => void;
  onApproach: (saveId: string, player: Player) => void;
  onLoan: (saveId: string, player: Player) => void;
  onRenew: (saveId: string, player: Player) => void;
  onTrainingChange: (saveId: string, intensity: TrainingIntensity) => void;
  onTacticChange: (saveId: string, tactic: TacticalStyle) => void;
  onHireCoach: (saveId: string, coach: import("./types").Coach) => void;
  onToggleStarter: (saveId: string, player: Player) => void;
  onAssignSlot: (saveId: string, position: PlayerPosition, playerId?: string) => void;
  onFormationChange: (saveId: string, formation: Formation) => void;
  onSuggestXI: (saveId: string) => void;
  onSetTransferListing: (
    saveId: string,
    player: Player,
    listing: "sale" | "loan",
  ) => void;
  onRelease: (saveId: string, player: Player) => void;
  onPromoteYouth: (saveId: string, player: YouthPlayer) => void;
  onRespond: (
    saveId: string,
    offer: TransferOffer,
    status: TransferOffer["status"],
    counterAmount?: number,
  ) => void;
  onAdvance: (saveId: string, result?: MatchResult) => void;
  onEconomyChange: (saveId: string, economy: ClubEconomy) => void;
  onUpgradeStadium: (saveId: string) => void;
  onRequestLoan: (saveId: string, amount: number, termWeeks: number, interestRatePercent: number) => void;
  onRepayLoan: (saveId: string, loanId: string, amount: number) => void;
  onAssignScout: (saveId: string, scoutId: string, league: string) => void;
  onHireScout: (saveId: string, scout: Scout) => void;
  onFireScout: (saveId: string, scoutId: string) => void;
  onIgnoreScoutTarget: (saveId: string, player: Player) => void;
  onDifficultyChange: (saveId: string, difficulty: GameDifficulty) => void;
  onTransferStrictnessChange: (saveId: string, strictness: TransferStrictness) => void;
  onAcceptExternalCoachOffer: (saveId: string, offer: CoachOffer) => void;
  onDeclineExternalCoachOffer: (saveId: string, offer: CoachOffer) => void;
  onDismissBriefing: (saveId: string, briefingId: string) => void;
}
function CareerRoute({
  saves,
  clubs: availableClubs,
  table,
  onHome,
  onToast,
  onApproach,
  onLoan,
  onRenew,
  onTrainingChange,
  onTacticChange,
  onHireCoach,
  onToggleStarter,
  onAssignSlot,
  onFormationChange,
  onSuggestXI,
  onSetTransferListing,
  onRelease,
  onPromoteYouth,
  onRespond,
  onAdvance,
  onEconomyChange,
  onUpgradeStadium,
  onRequestLoan,
  onRepayLoan,
  onAssignScout,
  onHireScout,
  onFireScout,
  onIgnoreScoutTarget,
  onDifficultyChange,
  onTransferStrictnessChange,
  onAcceptExternalCoachOffer,
  onDeclineExternalCoachOffer,
  onDismissBriefing,
}: CareerRouteProps): JSX.Element {
  const { saveId } = useParams<{ saveId: string }>();
  const save = saves.find((item) => item.id === saveId) || null;
  if (!save) return <Navigate to="/" replace />;
  const careerClubs = availableClubs.map((item) => ({
    ...item,
    division: save.clubDivisions?.[item.id] ?? item.division,
    level: save.clubLevels?.[item.id] ?? item.level,
  }));
  const club =
    careerClubs.find((item) => item.id === save.clubId) || careerClubs[0];
  const saveTable =
    save.leagueTable?.some((row) => currentClubName(row.club) === club.name)
      ? save.leagueTable
      : getSeedLeagueTable(club.country);
  return (
    <DashboardPage
      club={club}
      manager={save.manager}
      save={save}
      table={saveTable || table}
      clubs={careerClubs}
      onHome={onHome}
      onToast={onToast}
      onApproach={(player) => onApproach(save.id, player)}
      onLoan={(player) => onLoan(save.id, player)}
      onRenew={(player) => onRenew(save.id, player)}
      onTrainingChange={(intensity) => onTrainingChange(save.id, intensity)}
      onTacticChange={(tactic) => onTacticChange(save.id, tactic)}
      onHireCoach={(coach) => onHireCoach(save.id, coach)}
      onToggleStarter={(player) => onToggleStarter(save.id, player)}
      onAssignSlot={(position, playerId) =>
        onAssignSlot(save.id, position, playerId)
      }
      onFormationChange={(formation) => onFormationChange(save.id, formation)}
      onSuggestXI={() => onSuggestXI(save.id)}
      onSetTransferListing={(player, listing) =>
        onSetTransferListing(save.id, player, listing)
      }
      onRelease={(player) => onRelease(save.id, player)}
      onPromoteYouth={(player) => onPromoteYouth(save.id, player)}
      onRespond={(offer, status, counterAmount) =>
        onRespond(save.id, offer, status, counterAmount)
      }
      onAdvance={(result) => onAdvance(save.id, result)}
      onEconomyChange={(economy) => onEconomyChange(save.id, economy)}
      onUpgradeStadium={() => onUpgradeStadium(save.id)}
      onRequestLoan={(amount, termWeeks, interestRatePercent) =>
        onRequestLoan(save.id, amount, termWeeks, interestRatePercent)
      }
      onRepayLoan={(loanId, amount) =>
        onRepayLoan(save.id, loanId, amount)
      }
       onAssignScout={(scoutId, league) =>
         onAssignScout(save.id, scoutId, league)
       }
       onHireScout={(scout) => onHireScout(save.id, scout)}
       onFireScout={(scoutId) => onFireScout(save.id, scoutId)}
       onIgnoreScoutTarget={(player) => onIgnoreScoutTarget(save.id, player)}
       onDifficultyChange={(difficulty) =>
         onDifficultyChange(save.id, difficulty)
       }
       onTransferStrictnessChange={(strictness) =>
         onTransferStrictnessChange(save.id, strictness)
       }
       onAcceptExternalCoachOffer={(offer) =>
         onAcceptExternalCoachOffer(save.id, offer)
       }
       onDeclineExternalCoachOffer={(offer) =>
         onDeclineExternalCoachOffer(save.id, offer)
       }
       onDismissBriefing={(briefingId) => onDismissBriefing(save.id, briefingId)}
     />
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
