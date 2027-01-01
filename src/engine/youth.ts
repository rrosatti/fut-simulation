import type { Club, Player, PlayerPosition, YouthPlayer } from "../types";

const names = [
  "Luca Bell",
  "Samir Cole",
  "Theo Grant",
  "Nico Vale",
  "Rafi Moore",
  "Evan Stone",
];
const positions: PlayerPosition[] = ["GK", "CB", "DM", "WG", "FW"];

export function promoteYouthPlayer(
  youth: YouthPlayer,
  clubId: string,
): Player {
  return {
    id: youth.id,
    name: youth.name,
    clubId,
    position: youth.position,
    age: youth.age,
    level: youth.level,
    goals: 0,
    assists: 0,
    appearances: 0,
    minutesPlayed: 0,
    cleanSheets: 0,
    goalsConceded: 0,
    salary: Math.round((youth.level * 0.03 + 0.2) * 10) / 10,
    marketValue: Math.round((youth.level * youth.level * 0.008 + 1) * 10) / 10,
    injured: false,
    condition: 100,
    morale: 75,
    injuryWeeks: 0,
    yellowCards: 0,
    redCards: 0,
    suspensionWeeks: 0,
    contractYearsRemaining: 3,
    superstar: youth.potential >= 85,
    seasonHistory: [],
  };
}

export function createYouthAcademy(
  club: Club,
  intakeKey = "2025-08-16",
): YouthPlayer[] {
  return [0, 1, 2].map(
    (index): YouthPlayer => ({
      id: `${club.id}-academy-${intakeKey}-${index + 1}`,
      name: names[(index + club.level) % names.length],
      clubId: club.id,
      position: positions[(index + club.level) % positions.length],
      age: 16 + index,
      level: Math.max(42, club.level - 25 + index * 2),
      potential: Math.min(95, club.level + 12 - index),
      joinedAt: intakeKey,
    }),
  );
}

export function processYouthDismissals(
  academy: YouthPlayer[],
  currentDate: string,
): YouthPlayer[] {
  const current = new Date(`${currentDate}T12:00:00Z`).getTime();
  const twoYearsMs = 2 * 365 * 24 * 60 * 60 * 1000;
  return academy.filter((player) => {
    const joined = new Date(`${player.joinedAt}T12:00:00Z`).getTime();
    return current - joined < twoYearsMs;
  });
}
