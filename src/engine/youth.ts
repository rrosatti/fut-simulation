import type { Club, PlayerPosition, YouthPlayer } from "../types";

const names = [
  "Luca Bell",
  "Samir Cole",
  "Theo Grant",
  "Nico Vale",
  "Rafi Moore",
  "Evan Stone",
];
const positions: PlayerPosition[] = ["GK", "CB", "DM", "WG", "FW"];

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
