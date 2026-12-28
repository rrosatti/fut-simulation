import { clubs } from "./clubs";
import type { Player, PlayerPosition } from "../types";

const names = [
  "Elliot Ward",
  "Milo Santos",
  "Jon Bell",
  "Tariq Vale",
  "Noah Mercer",
  "Rui Costa",
  "Cameron Dale",
  "Isaac Moore",
];
const positions: PlayerPosition[] = ["GK", "CB", "DM", "WG", "FW", "LB", "RB", "CB", "DM", "MD", "WG", "FW", "CB", "DM", "FW"];

export const seedPlayers: Player[] = clubs.flatMap((club, clubIndex) =>
  positions.map((position, playerIndex): Player => {
    const level = Math.min(96, club.level + 4 - playerIndex * 3);
    return {
      id: `${club.id}-${position.toLowerCase()}-${playerIndex + 1}`,
      name: names[(clubIndex * 2 + playerIndex) % names.length],
      clubId: club.id,
      position,
      age: 20 + ((clubIndex + playerIndex * 3) % 13),
      level,
      goals: position === "FW" ? 8 - clubIndex : position === "WG" ? 4 : 0,
      assists:
        position === "WG"
          ? 6 - Math.min(clubIndex, 4)
          : position === "FW"
            ? 3
            : 1,
      appearances: 0,
      minutesPlayed: 0,
      cleanSheets: 0,
      goalsConceded: 0,
      salary: Math.round((level * 0.045 + 0.4) * 10) / 10,
      contractYearsRemaining: 2 + ((clubIndex + playerIndex) % 3),
      marketValue: Math.round((level * level * 0.012 + 2) * 10) / 10,
      injured: false,
      condition: 82 + ((clubIndex + playerIndex * 5) % 18),
      morale: 72 + ((clubIndex * 3 + playerIndex) % 20),
      injuryWeeks: 0,
      yellowCards: 0,
      redCards: 0,
      suspensionWeeks: 0,
      superstar: level >= 80,
    };
  }),
);
