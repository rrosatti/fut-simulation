import LZString from "lz-string";
import type { CareerSave } from "../types";
import { getSeedLeagueTable } from "./league";
import { reconcileCupState } from "../engine/cup";
import { clubs } from "./clubs";
import { seedScouts } from "./scouts";
import { seedCoaches } from "./coaches";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import { seedPlayers } from "./players";
import { isTransferWindowOpen } from "../engine/transferWindow";
import { createBoardObjectives } from "../engine/board";
import { createYouthAcademy } from "../engine/youth";
import { autoPickStartingXI } from "../engine/formations";
import { normalizeScoutLeague } from "../engine/scouting";
import { selectRetiringPlayers } from "../engine/retirements";
import { currentClubName } from "./clubMigration";

export const SAVES_STORAGE_KEY = "fut-simulator-saves";
const COMPRESSED_PREFIX = "lz:";

export function normalizeCareerSave(save: Partial<CareerSave>): CareerSave {
  const managedClub = clubs.find((club) => club.id === save.clubId);
  const savedTable = save.leagueTable?.map((row) => ({
    ...row,
    club: currentClubName(row.club),
  }));
  const leagueTable =
    savedTable?.length &&
    (managedClub
      ? savedTable.some((row) => row.club === managedClub.name)
      : true)
      ? savedTable
      : getSeedLeagueTable(managedClub?.country);
  const cupState = reconcileCupState(
    {
      cupMatches: save.cupMatches || [],
      pendingCupRound: save.pendingCupRound,
      clubLevels: save.clubLevels,
      clubDivisions: save.clubDivisions,
    },
    clubs,
  );
  return {
    ...save,
    updatedAt: save.updatedAt || save.createdAt || new Date().toISOString(),
    matchHistory: (save.matchHistory || []).map((match) => ({
      ...match,
      homeClub: currentClubName(match.homeClub),
      awayClub: currentClubName(match.awayClub),
    })),
    leagueTable,
    offers: (save.offers || []).map((offer) => ({
      ...offer,
      type: offer.type || "transfer",
    })),
    currentMatchday: save.currentMatchday || 1,
    currentDate: save.currentDate || "2025-08-16",
    cupMatches: cupState.cupMatches.map((match) => ({
      ...match,
      homeLabel: match.homeLabel
        ? currentClubName(match.homeLabel)
        : match.homeLabel,
      awayLabel: match.awayLabel
        ? currentClubName(match.awayLabel)
        : match.awayLabel,
    })),
    pendingCupRound: cupState.pendingCupRound,
    clubWorldCupMatches: save.clubWorldCupMatches || [],
    economy: save.economy || {
      budget: clubs.find((club) => club.id === save.clubId)?.budget || 0,
      stadiumCapacity:
        clubs.find((club) => club.id === save.clubId)?.capacity || 0,
      ticketPrice: 32,
    },
    scouts: (save.scouts || seedScouts).map((scout) => ({
      ...scout,
      assignedLeague: normalizeScoutLeague(scout.assignedLeague, clubs),
      salary: scout.salary ?? scout.level * 0.06,
    })),
    coach: save.coach || seedCoaches[0],
    trainingIntensity: save.trainingIntensity || "Balanced",
    tacticalStyle: save.tacticalStyle || "Balanced",
    startingXI:
      save.startingXI ||
      (save.players || seedPlayers)
        .filter((player) => player.clubId === save.clubId)
        .slice(0, 11)
        .map((player) => player.id),
    transferWindow: isTransferWindowOpen(save.currentDate || "2025-08-16")
      ? "open"
      : "closed",
    boardConfidence: save.boardConfidence ?? 65,
    boardObjectives: save.boardObjectives || createBoardObjectives(),
    clubDivisions:
      save.clubDivisions ||
      Object.fromEntries(clubs.map((club) => [club.id, club.division])),
    clubLevels:
      save.clubLevels ||
      Object.fromEntries(clubs.map((club) => [club.id, club.level])),
    trophyHistory: save.trophyHistory || [],
    briefings: save.briefings || [],
    youthAcademy:
      save.youthAcademy ||
      createYouthAcademy(
        clubs.find((club) => club.id === save.clubId) || clubs[0],
      ),
    fixtures: (
      save.fixtures ||
      (() => {
        const allFixtures = generateLeagueFixtures(clubs);
        return allFixtures;
      })()
    ).map((fixture) =>
      fixture.result
        ? {
            ...fixture,
            result: {
              ...fixture.result,
              homeClub: currentClubName(fixture.result.homeClub),
              awayClub: currentClubName(fixture.result.awayClub),
            },
          }
        : fixture,
    ),
    seasonAwards: save.seasonAwards || [],
    transactions: save.transactions || [],
    ignoredScoutTargetIds: save.ignoredScoutTargetIds || [],
    dismissedBriefings: save.dismissedBriefings || [],
    difficulty: save.difficulty || "Normal",
    transferStrictness: save.transferStrictness || "Balanced",
    retiringPlayerIds:
      save.retiringPlayerIds ||
      selectRetiringPlayers(save.players || seedPlayers, save.clubId),
    transferHistory: save.transferHistory || [],
    coachHistory: save.coachHistory || [],
    coachOffers: save.coachOffers || [],
    players: (save.players || seedPlayers).map((player) => ({
      ...player,
      condition: player.condition || 100,
      morale: player.morale ?? 75,
      contractYearsRemaining: player.contractYearsRemaining ?? 2,
      injuryWeeks: player.injuryWeeks || 0,
      yellowCards: player.yellowCards || 0,
      redCards: player.redCards || 0,
      suspensionWeeks: player.suspensionWeeks || 0,
      seasonHistory: player.seasonHistory || [],
    })),
  } as CareerSave;
}

export function listSaves(): CareerSave[] {
  try {
    const raw = localStorage.getItem(SAVES_STORAGE_KEY);
    if (!raw) return [];
    const payload = raw.startsWith(COMPRESSED_PREFIX)
      ? LZString.decompressFromBase64(raw.slice(COMPRESSED_PREFIX.length))
      : raw;
    const saved = JSON.parse(payload || "[]") as Partial<CareerSave>[];
    return saved.map(normalizeCareerSave);
  } catch {
    return [];
  }
}

export function saveCareers(saves: CareerSave[]): void {
  const updatedAt = new Date().toISOString();
  const payload = JSON.stringify(saves.map((save) => ({ ...save, updatedAt })));
  localStorage.setItem(
    SAVES_STORAGE_KEY,
    COMPRESSED_PREFIX + LZString.compressToBase64(payload),
  );
}

export function saveCareersFast(saves: CareerSave[]): void {
  const updatedAt = new Date().toISOString();
  const payload = JSON.stringify(saves.map((save) => ({ ...save, updatedAt })));
  try {
    localStorage.setItem(SAVES_STORAGE_KEY, payload);
  } catch {
    localStorage.removeItem(SAVES_STORAGE_KEY);
    localStorage.setItem(
      SAVES_STORAGE_KEY,
      COMPRESSED_PREFIX + LZString.compressToBase64(payload),
    );
  }
}

export function createCareer({
  name,
  manager,
  clubId,
  leagueTable,
  cupMatches,
  economy,
  scouts,
  coach,
  fixtures,
  players,
}: Pick<
  CareerSave,
  | "name"
  | "manager"
  | "clubId"
  | "leagueTable"
  | "cupMatches"
  | "economy"
  | "scouts"
  | "coach"
  | "fixtures"
  | "players"
>): CareerSave {
  const managedClub = clubs.find((club) => club.id === clubId);
  return {
    id:
      crypto.randomUUID?.() ||
      `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: name.trim(),
    manager: manager.trim(),
    clubId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    season: "2025/26",
    matchHistory: [],
    leagueTable,
    offers: [],
    currentMatchday: 1,
    currentDate: "2025-08-16",
    cupMatches,
    clubWorldCupMatches: [],
    economy,
    scouts,
    coach,
    trainingIntensity: "Balanced",
    tacticalStyle: "Balanced",
    formation: "4-3-3",
    startingXI: autoPickStartingXI(players, clubId, "4-3-3"),
    transferWindow: "open",
    boardConfidence: 65,
    boardObjectives: createBoardObjectives(
      clubs.find((club) => club.id === clubId)?.level || 65,
    ),
    youthAcademy: createYouthAcademy(
      clubs.find((club) => club.id === clubId) || clubs[0],
    ),
    clubDivisions: Object.fromEntries(
      clubs.map((club) => [club.id, club.division]),
    ),
    clubLevels: Object.fromEntries(clubs.map((club) => [club.id, club.level])),
    trophyHistory: [],
    briefings: [],
    dismissedBriefings: [],
    transferHistory: [],
    coachHistory: [],
    coachOffers: [],
    fixtures: fixtures,
    seasonAwards: [],
    transactions: [],
    ignoredScoutTargetIds: [],
    difficulty: "Normal",
    transferStrictness: "Balanced",
    retiringPlayerIds: selectRetiringPlayers(players, clubId),
    players,
  };
}
