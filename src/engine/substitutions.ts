import { getPlayerGroup, playerRating } from "./formations";
import type { MatchSubstitution, Player } from "../types";

export const MAX_SUBSTITUTIONS = 5;

export function getSubstitutedOffPlayerIds(
  substitutions: MatchSubstitution[],
  clubId: string,
): Set<string> {
  return new Set(
    substitutions
      .filter((substitution) => substitution.clubId === clubId)
      .map((substitution) => substitution.outgoingPlayerId),
  );
}

function projectedMatchRating(player: Player, minute: number): number {
  const condition = Math.max(50, player.condition - minute * 0.1);
  return player.level * (condition / 100);
}

export function selectAutomaticSubstitution(
  players: Player[],
  clubId: string,
  lineup: string[],
  minute: number,
  substitutions: MatchSubstitution[] = [],
): MatchSubstitution | null {
  if (minute <= 0 || minute >= 90) return null;
  if (
    substitutions.filter((substitution) => substitution.clubId === clubId)
      .length >= MAX_SUBSTITUTIONS
  )
    return null;

  const squad = players.filter((player) => player.clubId === clubId);
  const available = squad.filter(
    (player) => !player.injured && player.suspensionWeeks === 0,
  );
  const onPitch = available.filter((player) => lineup.includes(player.id));
  const previouslyOutgoing = new Set(
    substitutions
      .filter((substitution) => substitution.clubId === clubId)
      .map((substitution) => substitution.outgoingPlayerId),
  );
  const previouslyIncoming = new Set(
    substitutions
      .filter((substitution) => substitution.clubId === clubId)
      .map((substitution) => substitution.incomingPlayerId),
  );
  const outgoing = onPitch
    .filter(
      (player) =>
        !previouslyOutgoing.has(player.id) &&
        !previouslyIncoming.has(player.id),
    )
    .sort(
      (first, second) =>
        projectedMatchRating(first, minute) -
        projectedMatchRating(second, minute),
    )[0];
  if (!outgoing) return null;

  const incoming = available
    .filter(
      (player) =>
        !lineup.includes(player.id) &&
        !previouslyOutgoing.has(player.id) &&
        getPlayerGroup(player) === getPlayerGroup(outgoing),
    )
    .sort((first, second) => playerRating(second) - playerRating(first))[0];
  if (
    !incoming ||
    playerRating(incoming) <= projectedMatchRating(outgoing, minute)
  )
    return null;

  return {
    clubId,
    outgoingPlayerId: outgoing.id,
    incomingPlayerId: incoming.id,
    minute,
  };
}
