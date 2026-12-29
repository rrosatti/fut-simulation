import { clubs } from "./clubs";
import type { Player, PlayerPosition } from "../types";

const names = [
  "Elliot Ward", "Milo Santos", "Jon Bell", "Tariq Vale",
  "Noah Mercer", "Rui Costa", "Cameron Dale", "Isaac Moore",
  "Andre Silva", "Kofi Mensah", "Lars Berg", "Mateo Reyes",
  "Owen Fletcher", "Dev Patel", "Marco Rossi", "Ibrahim Toure",
  "Jasper Quinn", "Ravi Nair", "Tomas Vrba", "Hugo Lindberg",
  "Callum Reed", "Nico Sato", "Sam Okafor", "Levi Frost"
];
const positions: PlayerPosition[] = [
  "GK", "CB", "LB", "RB", "DM", "MD", "WG", "FW",
  "GK", "CB", "LB", "RB", "DM", "MD", "WG", "FW",
  "CB", "DM", "MD", "WG", "FW", "CB"
];

export const seedPlayers: Player[] = clubs.flatMap((club, clubIndex) =>
  positions.map((position, playerIndex): Player => {
    const level = Math.max(42, Math.min(96, club.level + 4 - Math.floor(playerIndex * 1.5)));
    return {
      id: `${club.id}-${position.toLowerCase()}-${playerIndex + 1}`,
      name: names[(clubIndex * 2 + playerIndex) % names.length],
      clubId: club.id,
      position,
      age: 18 + ((clubIndex + playerIndex * 3) % 15),
      level,
      goals: 0,
      assists: 0,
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
      seasonHistory: [],
    };
  }),
);
