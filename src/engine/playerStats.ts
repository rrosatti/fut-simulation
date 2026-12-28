import type { Club, MatchResult, Player } from '../types';

export interface MatchParticipantContext {
  managedClubId: string;
  startingXI: string[];
}

function isAvailable(player: Player): boolean {
  return !player.injured && player.suspensionWeeks === 0;
}

function selectParticipants(players: Player[], clubId: string, context?: MatchParticipantContext): Player[] {
  const roster = players.filter((player) => player.clubId === clubId && isAvailable(player));
  if (context && clubId === context.managedClubId && context.startingXI.length > 0) {
    return roster.filter((player) => context.startingXI.includes(player.id));
  }
  return [...roster]
    .sort((first, second) => second.level * (second.condition / 100) - first.level * (first.condition / 100))
    .slice(0, 11);
}

function addTeamStats(players: Player[], participants: Player[], goals: number): Player[] {
  if (goals <= 0) return players;
  const participantIds = new Set(participants.map((participant) => participant.id));
  const scorer = participants.filter((participant) => participant.position === 'FW' || participant.position === 'WG').sort((first, second) => second.level - first.level)[0];
  const assister = participants.filter((participant) => participant.position === 'WG' && participant.id !== scorer?.id).sort((first, second) => second.level - first.level)[0];
  return players.map((player) => {
    if (!participantIds.has(player.id)) return player;
    if (player.id === scorer?.id) return { ...player, goals: player.goals + goals };
    if (player.id === assister?.id) return { ...player, assists: player.assists + goals };
    return player;
  });
}

function applyResult(players: Player[], result: MatchResult, clubs: Club[], context?: MatchParticipantContext): Player[] {
  const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
  const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
  if (!homeId || !awayId) return players;

  const homeParticipants = selectParticipants(players, homeId, context);
  const awayParticipants = selectParticipants(players, awayId, context);
  const playedIds = new Set([...homeParticipants, ...awayParticipants].map((participant) => participant.id));
  const withAppearances = players.map((player) => playedIds.has(player.id)
    ? { ...player, appearances: (player.appearances || 0) + 1, minutesPlayed: (player.minutesPlayed || 0) + 90 }
    : player
  );

  const withHomeGoals = addTeamStats(withAppearances, homeParticipants, result.homeGoals);
  const withGoals = addTeamStats(withHomeGoals, awayParticipants, result.awayGoals);

  const homeKeeper = homeParticipants.filter((participant) => participant.position === 'GK').sort((first, second) => second.level - first.level)[0];
  const awayKeeper = awayParticipants.filter((participant) => participant.position === 'GK').sort((first, second) => second.level - first.level)[0];
  return withGoals.map((player) => {
    const isHomeKeeper = player.id === homeKeeper?.id;
    const isAwayKeeper = player.id === awayKeeper?.id;
    if (!isHomeKeeper && !isAwayKeeper) return player;
    const conceded = isHomeKeeper ? result.awayGoals : result.homeGoals;
    return { ...player, goalsConceded: (player.goalsConceded || 0) + conceded, cleanSheets: (player.cleanSheets || 0) + (conceded === 0 ? 1 : 0) };
  });
}

export function applyMatchPlayerStats(players: Player[], results: MatchResult[], clubs: Club[], context?: MatchParticipantContext): Player[] {
  return results.reduce((current, result) => applyResult(current, result, clubs, context), players);
}

export function applyMatchDiscipline(players: Player[], results: MatchResult[], clubs: Club[]): Player[] {
  return results.reduce((current, result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    const updateTeam = (roster: Player[], clubId: string | undefined, yellows: number, reds: number): Player[] => {
      if (!clubId) return roster;
      const defenders = roster.filter((player) => player.clubId === clubId && ['CB', 'DM', 'LB', 'RB'].includes(player.position)).sort((first, second) => second.level - first.level);
      return roster.map((player) => {
        if (player.id === defenders[0]?.id) return { ...player, yellowCards: player.yellowCards + yellows, redCards: player.redCards + reds, suspensionWeeks: reds > 0 ? Math.max(player.suspensionWeeks, 2) : player.suspensionWeeks };
        return player;
      });
    };
    return updateTeam(updateTeam(current, homeId, result.homeYellowCards || 0, result.homeRedCards || 0), awayId, result.awayYellowCards || 0, result.awayRedCards || 0);
  }, players);
}

export function applyMatchMorale(players: Player[], results: MatchResult[], clubs: Club[]): Player[] {
  return results.reduce((current, result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    const homeDelta = result.homeGoals > result.awayGoals ? 4 : result.homeGoals < result.awayGoals ? -3 : 1;
    const awayDelta = result.awayGoals > result.homeGoals ? 4 : result.awayGoals < result.homeGoals ? -3 : 1;
    return current.map((player) => {
      const delta = player.clubId === homeId ? homeDelta : player.clubId === awayId ? awayDelta : 0;
      return delta === 0 ? player : { ...player, morale: Math.min(100, Math.max(0, player.morale + delta)) };
    });
  }, players);
}
