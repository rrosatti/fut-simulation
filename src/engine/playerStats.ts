import type { Club, MatchResult, Player } from '../types';

function addTeamStats(players: Player[], clubId: string, goals: number): Player[] {
  if (goals <= 0) return players;
  const scorers = players.filter((player) => player.clubId === clubId && (player.position === 'FW' || player.position === 'WG')).sort((first, second) => second.level - first.level);
  const assister = players.filter((player) => player.clubId === clubId && player.position === 'WG').sort((first, second) => second.level - first.level)[0];
  return players.map((player) => {
    if (player.id === scorers[0]?.id) return { ...player, goals: player.goals + goals, assists: player.assists + (assister?.id === player.id ? 0 : goals) };
    if (player.id === assister?.id) return { ...player, assists: player.assists + goals };
    return player;
  });
}

export function applyMatchPlayerStats(players: Player[], results: MatchResult[], clubs: Club[]): Player[] {
  return results.reduce((current, result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    const withHome = homeId ? addTeamStats(current, homeId, result.homeGoals) : current;
    const withAway = awayId ? addTeamStats(withHome, awayId, result.awayGoals) : withHome;
    return withAway.map((player) => {
      if (player.position !== 'GK') return player;
      const isHome = player.clubId === homeId;
      const isAway = player.clubId === awayId;
      if (!isHome && !isAway) return player;
      const conceded = isHome ? result.awayGoals : result.homeGoals;
      return { ...player, appearances: (player.appearances || 0) + 1, minutesPlayed: (player.minutesPlayed || 0) + 90, goalsConceded: (player.goalsConceded || 0) + conceded, cleanSheets: (player.cleanSheets || 0) + (conceded === 0 ? 1 : 0) };
    });
  }, players);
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
