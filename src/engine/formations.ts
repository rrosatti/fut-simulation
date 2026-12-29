import type { Formation, Player, PlayerPosition } from '../types';

export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'ATT';

export const FORMATION_REQUIREMENTS: Record<Formation, Record<PositionGroup, number>> = {
  '4-3-3': { GK: 1, DEF: 4, MID: 3, ATT: 3 },
  '4-4-2': { GK: 1, DEF: 4, MID: 4, ATT: 2 },
  '3-5-2': { GK: 1, DEF: 3, MID: 5, ATT: 2 },
  '4-2-3-1': { GK: 1, DEF: 4, MID: 5, ATT: 1 }
};

export const POSITION_GROUPS: Record<PlayerPosition, PositionGroup> = {
  GK: 'GK',
  LB: 'DEF',
  CB: 'DEF',
  RB: 'DEF',
  DM: 'MID',
  MD: 'MID',
  WG: 'ATT',
  FW: 'ATT'
};

export const GROUP_LABELS: Record<PositionGroup, string> = {
  GK: 'goalkeeper',
  DEF: 'defensive',
  MID: 'midfield',
  ATT: 'attacking'
};

export const POSITION_GROUPS_ORDER: PositionGroup[] = ['GK', 'DEF', 'MID', 'ATT'];

export const AI_FORMATION: Formation = '4-4-2';

export type EffectiveXIMap = Record<string, string[]>;

export function getPlayerGroup(player: Player): PositionGroup {
  return POSITION_GROUPS[player.position];
}

export function playerRating(player: Player): number {
  return player.level * (player.condition / 100);
}

export function countXIByGroup(players: Player[], startingXI: string[]): Record<PositionGroup, number> {
  const counts: Record<PositionGroup, number> = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  players.filter((player) => startingXI.includes(player.id)).forEach((player) => {
    counts[getPlayerGroup(player)] += 1;
  });
  return counts;
}

export function canAddPlayerToStartingXI(players: Player[], formation: Formation, startingXI: string[], player: Player): boolean {
  if (startingXI.includes(player.id)) return true;
  const counts = countXIByGroup(players, startingXI);
  const requirement = FORMATION_REQUIREMENTS[formation];
  return counts[getPlayerGroup(player)] < requirement[getPlayerGroup(player)];
}

export function rebuildStartingXI(players: Player[], clubId: string, formation: Formation, previousXI: string[]): string[] {
  const requirement = FORMATION_REQUIREMENTS[formation];
  const squad = players.filter((player) => player.clubId === clubId);
  const available = squad.filter((player) => !player.injured && player.suspensionWeeks === 0);
  const selected: string[] = [];

  POSITION_GROUPS_ORDER.forEach((group) => {
    squad
      .filter((player) => previousXI.includes(player.id) && getPlayerGroup(player) === group)
      .sort((first, second) => playerRating(second) - playerRating(first))
      .slice(0, requirement[group])
      .forEach((player) => selected.push(player.id));
  });

  const selectedCount = (group: PositionGroup): number => squad.filter((player) => selected.includes(player.id) && getPlayerGroup(player) === group).length;
  POSITION_GROUPS_ORDER.forEach((group) => {
    available
      .filter((player) => !selected.includes(player.id) && getPlayerGroup(player) === group)
      .sort((first, second) => playerRating(second) - playerRating(first))
      .slice(0, requirement[group] - selectedCount(group))
      .forEach((player) => selected.push(player.id));
  });

  return selected;
}

export function autoPickStartingXI(players: Player[], clubId: string, formation: Formation): string[] {
  return rebuildStartingXI(players, clubId, formation, []);
}

export function resolveEffectiveXI(players: Player[], clubId: string, formation: Formation, selectedXI?: string[]): string[] {
  const requirement = FORMATION_REQUIREMENTS[formation];
  const squad = players.filter((player) => player.clubId === clubId);
  const available = squad.filter((player) => !player.injured && player.suspensionWeeks === 0);
  const effective: string[] = [];

  POSITION_GROUPS_ORDER.forEach((group) => {
    squad
      .filter((player) => (selectedXI?.includes(player.id) ?? false) && getPlayerGroup(player) === group)
      .sort((first, second) => playerRating(second) - playerRating(first))
      .slice(0, requirement[group])
      .filter((player) => available.some((candidate) => candidate.id === player.id))
      .forEach((player) => effective.push(player.id));
  });

  const effectiveCount = (group: PositionGroup): number => available.filter((player) => effective.includes(player.id) && getPlayerGroup(player) === group).length;
  POSITION_GROUPS_ORDER.forEach((group) => {
    available
      .filter((player) => !effective.includes(player.id) && getPlayerGroup(player) === group)
      .sort((first, second) => playerRating(second) - playerRating(first))
      .slice(0, requirement[group] - effectiveCount(group))
      .forEach((player) => effective.push(player.id));
  });

  return effective;
}
