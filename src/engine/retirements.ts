import type { Player } from "../types";

export function selectRetiringPlayers(
  players: Player[],
  clubId?: string,
): string[] {
  const eligible = players.filter(
    (player) => (!clubId || player.clubId === clubId) && player.age >= 33,
  );
  const retiring: string[] = [];
  for (const player of eligible) {
    const chance = player.age >= 36 ? 0.8 : player.age >= 34 ? 0.45 : 0.2;
    // Simple deterministic hash/pseudo-random based on player id length & age
    const pseudoRand = ((player.id.charCodeAt(0) + player.age * 7) % 100) / 100;
    if (pseudoRand < chance) {
      retiring.push(player.id);
    }
  }
  return retiring;
}

export function processRetirements(
  players: Player[],
  retiringIds: string[],
): Player[] {
  const retiringSet = new Set(retiringIds);
  return players.filter((player) => !retiringSet.has(player.id));
}
