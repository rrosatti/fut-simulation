import type { Formation, Player, PlayerPosition } from "../types";

export type PositionGroup = "GK" | "DEF" | "MID" | "ATT";

export const FORMATION_REQUIREMENTS: Record<
  Formation,
  Record<PositionGroup, number>
> = {
  "4-3-3": { GK: 1, DEF: 4, MID: 3, ATT: 3 },
  "4-4-2": { GK: 1, DEF: 4, MID: 4, ATT: 2 },
  "3-5-2": { GK: 1, DEF: 3, MID: 5, ATT: 2 },
  "4-2-3-1": { GK: 1, DEF: 4, MID: 5, ATT: 1 },
};

export interface FormationSlot {
  position: PlayerPosition;
  line: PositionGroup;
}

export const FORMATION_SLOTS: Record<Formation, FormationSlot[]> = {
  "4-3-3": [
    { position: "GK", line: "GK" },
    { position: "LB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "RB", line: "DEF" },
    { position: "DM", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "WG", line: "ATT" },
    { position: "FW", line: "ATT" },
    { position: "WG", line: "ATT" },
  ],
  "4-4-2": [
    { position: "GK", line: "GK" },
    { position: "LB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "RB", line: "DEF" },
    { position: "DM", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "FW", line: "ATT" },
    { position: "FW", line: "ATT" },
  ],
  "3-5-2": [
    { position: "GK", line: "GK" },
    { position: "CB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "LB", line: "MID" },
    { position: "DM", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "RB", line: "MID" },
    { position: "FW", line: "ATT" },
    { position: "FW", line: "ATT" },
  ],
  "4-2-3-1": [
    { position: "GK", line: "GK" },
    { position: "LB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "CB", line: "DEF" },
    { position: "RB", line: "DEF" },
    { position: "DM", line: "MID" },
    { position: "DM", line: "MID" },
    { position: "WG", line: "MID" },
    { position: "MD", line: "MID" },
    { position: "WG", line: "MID" },
    { position: "FW", line: "ATT" },
  ],
};

export const POSITION_GROUPS: Record<PlayerPosition, PositionGroup> = {
  GK: "GK",
  LB: "DEF",
  CB: "DEF",
  RB: "DEF",
  DM: "MID",
  MD: "MID",
  WG: "ATT",
  FW: "ATT",
};

export const GROUP_LABELS: Record<PositionGroup, string> = {
  GK: "goalkeeper",
  DEF: "defensive",
  MID: "midfield",
  ATT: "attacking",
};

export const POSITION_GROUPS_ORDER: PositionGroup[] = [
  "GK",
  "DEF",
  "MID",
  "ATT",
];

export const AI_FORMATION: Formation = "4-4-2";

export type EffectiveXIMap = Record<string, string[]>;

export interface MatchLineup {
  formation: Formation;
  playerIds: string[];
  removedPlayerIds?: string[];
}

export type MatchLineupMap = Record<string, MatchLineup>;

export function getPlayerGroup(player: Player): PositionGroup {
  return POSITION_GROUPS[player.position];
}

export function playerLevelAtPosition(
  player: Player,
  position: PlayerPosition,
): number {
  if (player.position === position) return player.level;
  const modifier = player.positionModifiers?.[position];
  if (modifier !== undefined) return Math.max(1, player.level + modifier);
  const sameLine = getPlayerGroup(player) === POSITION_GROUPS[position];
  const goalkeeperMismatch = player.position === "GK" || position === "GK";
  return Math.max(
    1,
    Math.round(
      player.level * (sameLine ? 0.9 : goalkeeperMismatch ? 0.65 : 0.8),
    ),
  );
}

export function playerRating(player: Player, slot?: FormationSlot): number {
  const level = slot
    ? playerLevelAtPosition(player, slot.position)
    : player.level;
  return level * (player.condition / 100);
}

export function isVersatile(player: Player): boolean {
  return (Object.keys(player.positionModifiers || {}) as PlayerPosition[]).some(
    (position) => position !== player.position,
  );
}

export function playerPositionLevels(
  player: Player,
): Array<{ position: PlayerPosition; level: number }> {
  return (Object.keys(player.positionModifiers || {}) as PlayerPosition[])
    .filter((position) => position !== player.position)
    .map((position) => ({
      position,
      level: playerLevelAtPosition(player, position),
    }))
    .sort((first, second) => second.level - first.level);
}

export interface StartingSlotAssignment {
  slot: FormationSlot;
  player?: Player;
}

function assignStartingSlots(
  players: Player[],
  formation: Formation,
  preferredIds: string[],
  requireAvailable: boolean,
  fillGaps: boolean,
): StartingSlotAssignment[] {
  const slots = FORMATION_SLOTS[formation];
  const preferredIdsSet = new Set(preferredIds);
  const preferred = players.filter(
    (player) =>
      preferredIdsSet.has(player.id) &&
      (!requireAvailable || (!player.injured && player.suspensionWeeks === 0)),
  );
  const assignments: Array<{ player?: Player }> = Array.from({
    length: slots.length,
  });
  const used = new Set<string>();

  slots.forEach((slot, index) => {
    const exactMatch = preferred
      .filter(
        (player) =>
          !used.has(player.id) &&
          (player.position === slot.position ||
            player.positionModifiers?.[slot.position] !== undefined),
      )
      .sort(
        (first, second) =>
          playerRating(second, slot) - playerRating(first, slot),
      )[0];
    if (!exactMatch) return;
    assignments[index] = { player: exactMatch };
    used.add(exactMatch.id);
  });

  slots.forEach((slot, index) => {
    if (assignments[index]) return;
    const lineMatch = preferred
      .filter(
        (player) =>
          !used.has(player.id) && getPlayerGroup(player) === slot.line,
      )
      .sort(
        (first, second) =>
          playerRating(second, slot) - playerRating(first, slot),
      )[0];
    if (!lineMatch) return;
    assignments[index] = { player: lineMatch };
    used.add(lineMatch.id);
  });

  const candidates = requireAvailable
    ? players.filter(
        (player) => !player.injured && player.suspensionWeeks === 0,
      )
    : players;
  if (fillGaps || preferred.length > used.size) {
    slots.forEach((slot, index) => {
      if (assignments[index]) return;
      const candidate = (fillGaps ? candidates : preferred)
        .filter(
          (player) =>
            !used.has(player.id) &&
            (slot.line === "GK"
              ? player.position === "GK"
              : player.position !== "GK"),
        )
        .sort(
          (first, second) =>
            playerRating(second, slot) - playerRating(first, slot),
        )[0];
      if (!candidate) return;
      assignments[index] = { player: candidate };
      used.add(candidate.id);
    });
  }

  return slots.map((slot, index) => ({
    slot,
    player: assignments[index]?.player,
  }));
}

export function resolveStartingSlots(
  players: Player[],
  formation: Formation,
  startingXI: string[],
): StartingSlotAssignment[] {
  return assignStartingSlots(players, formation, startingXI, false, false);
}

export function isGoalkeeperOption(player: Player): boolean {
  return player.position === "GK" || player.positionModifiers?.GK !== undefined;
}

export function canAddPlayerToStartingXI(
  players: Player[],
  formation: Formation,
  startingXI: string[],
  player: Player,
): boolean {
  if (startingXI.includes(player.id)) return true;
  if (startingXI.length >= FORMATION_SLOTS[formation].length) return false;
  if (!isGoalkeeperOption(player)) return true;
  return !players.some(
    (candidate) =>
      startingXI.includes(candidate.id) && isGoalkeeperOption(candidate),
  );
}

export function canRemovePlayerFromStartingXI(
  players: Player[],
  startingXI: string[],
  player: Player,
): boolean {
  if (!startingXI.includes(player.id)) return false;
  if (!isGoalkeeperOption(player)) return true;
  const goalkeepers = players.filter(
    (candidate) =>
      startingXI.includes(candidate.id) && isGoalkeeperOption(candidate),
  );
  return goalkeepers.length > 1;
}

export function replaceStartingSlot(
  players: Player[],
  formation: Formation,
  startingXI: string[],
  position: PlayerPosition,
  replacementId?: string,
): { startingXI?: string[]; error?: string } {
  const slots = FORMATION_SLOTS[formation];
  const slotIndex = slots.findIndex((slot) => slot.position === position);
  if (slotIndex < 0) return { error: "Unknown formation slot." };
  const slot = slots[slotIndex];
  const assignment = resolveStartingSlots(players, formation, startingXI)[
    slotIndex
  ];
  const occupant = assignment.player;
  const remaining = occupant
    ? startingXI.filter((id) => id !== occupant.id)
    : [...startingXI];
  const hasGoalkeeper = (ids: string[]): boolean =>
    players.some(
      (candidate) =>
        ids.includes(candidate.id) && isGoalkeeperOption(candidate),
    );

  if (!replacementId) {
    if (slot.line === "GK" && !hasGoalkeeper(remaining))
      return { error: "The starting XI must include a goalkeeper." };
    return { startingXI: remaining };
  }

  const replacement = players.find((item) => item.id === replacementId);
  if (!replacement) return { error: "This player is no longer in the squad." };
  if (replacement.id !== occupant?.id && startingXI.includes(replacement.id))
    return { error: "This player is already in the starting XI." };
  if (
    (slot.line === "GK" && !isGoalkeeperOption(replacement)) ||
    (slot.line !== "GK" && isGoalkeeperOption(replacement))
  )
    return { error: `${replacement.name} cannot play ${position}.` };
  if (remaining.length >= slots.length)
    return { error: "The starting XI is already full." };
  if (
    slot.line === "GK" &&
    !hasGoalkeeper(remaining) &&
    !isGoalkeeperOption(replacement)
  )
    return { error: "The starting XI must include a goalkeeper." };

  return { startingXI: [...remaining, replacement.id] };
}

export function rebuildStartingXI(
  players: Player[],
  clubId: string,
  formation: Formation,
  previousXI: string[],
): string[] {
  const squad = players.filter((player) => player.clubId === clubId);
  return assignStartingSlots(squad, formation, previousXI, true, true)
    .map((assignment) => assignment.player?.id)
    .filter((playerId): playerId is string => Boolean(playerId));
}

export function autoPickStartingXI(
  players: Player[],
  clubId: string,
  formation: Formation,
): string[] {
  return rebuildStartingXI(players, clubId, formation, []);
}

export function resolveEffectiveXI(
  players: Player[],
  clubId: string,
  formation: Formation,
  selectedXI?: string[],
): string[] {
  const squad = players.filter((player) => player.clubId === clubId);
  return assignStartingSlots(squad, formation, selectedXI || [], true, true)
    .map((assignment) => assignment.player?.id)
    .filter((playerId): playerId is string => Boolean(playerId));
}
