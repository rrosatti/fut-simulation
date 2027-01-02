import type {
  Club,
  MatchEvent,
  MatchResult,
  MatchSegment,
  MatchSubstitution,
  Player,
} from "../types";
import type { EffectiveXIMap } from "./formations";

function isAvailable(player: Player): boolean {
  return !player.injured && player.suspensionWeeks === 0;
}

function selectParticipantIds(
  players: Player[],
  clubId: string,
  context?: EffectiveXIMap,
): string[] {
  const effectiveXI = context?.[clubId];
  if (effectiveXI) return effectiveXI;
  const roster = players.filter(
    (player) => player.clubId === clubId && isAvailable(player),
  );
  return [...roster]
    .sort(
      (first, second) =>
        second.level * (second.condition / 100) -
        first.level * (first.condition / 100),
    )
    .slice(0, 11)
    .map((player) => player.id);
}

function activeLineup(
  startingXI: string[],
  substitutions: MatchSubstitution[],
  clubId: string,
  minute: number,
  events: MatchEvent[] = [],
): string[] {
  let lineup = [...startingXI];
  substitutions
    .filter(
      (substitution) =>
        substitution.clubId === clubId && substitution.minute <= minute,
    )
    .sort((first, second) => first.minute - second.minute)
    .forEach((substitution) => {
      const outgoingIndex = lineup.indexOf(substitution.outgoingPlayerId);
      if (
        outgoingIndex === -1 ||
        lineup.includes(substitution.incomingPlayerId)
      )
        return;
      lineup[outgoingIndex] = substitution.incomingPlayerId;
    });
  events
    .filter(
      (event) =>
        event.type === "red-card" &&
        event.clubId === clubId &&
        event.minute <= minute &&
        event.playerId,
    )
    .forEach((event) => {
      lineup = lineup.filter((playerId) => playerId !== event.playerId);
    });
  return lineup;
}

function participationMinutes(
  startingXI: string[],
  substitutions: MatchSubstitution[],
  clubId: string,
  events: MatchEvent[] = [],
): Map<string, number> {
  const spans = new Map<string, { start: number; end: number }>();
  startingXI.forEach((playerId) => spans.set(playerId, { start: 0, end: 90 }));
  substitutions
    .filter((substitution) => substitution.clubId === clubId)
    .sort((first, second) => first.minute - second.minute)
    .forEach((substitution) => {
      const outgoing = spans.get(substitution.outgoingPlayerId);
      if (!outgoing || spans.has(substitution.incomingPlayerId)) return;
      spans.set(substitution.outgoingPlayerId, {
        ...outgoing,
        end: substitution.minute,
      });
      spans.set(substitution.incomingPlayerId, {
        start: substitution.minute,
        end: 90,
      });
    });
  events
    .filter(
      (event) =>
        event.type === "red-card" && event.clubId === clubId && event.playerId,
    )
    .forEach((event) => {
      const span = spans.get(event.playerId!);
      if (span && span.end > event.minute)
        spans.set(event.playerId!, { ...span, end: event.minute });
    });

  const minutes = new Map<string, number>();
  spans.forEach((span, playerId) => {
    const played = Math.max(0, span.end - span.start);
    if (played > 0) minutes.set(playerId, played);
  });
  return minutes;
}

function addEventGoals(players: Player[], events: MatchEvent[]): Player[] {
  const goalCounts = new Map<string, number>();
  const assistCounts = new Map<string, number>();
  events
    .filter((event) => event.type === "goal")
    .forEach((event) => {
      if (event.playerId)
        goalCounts.set(
          event.playerId,
          (goalCounts.get(event.playerId) || 0) + 1,
        );
      if (event.assistPlayerId)
        assistCounts.set(
          event.assistPlayerId,
          (assistCounts.get(event.assistPlayerId) || 0) + 1,
        );
    });

  return players.map((player) => {
    const goals = goalCounts.get(player.id) || 0;
    const assists = assistCounts.get(player.id) || 0;
    if (!goals && !assists) return player;
    return {
      ...player,
      goals: player.goals + (player.position === "GK" ? 0 : goals),
      assists: player.assists + (player.position === "GK" ? 0 : assists),
    };
  });
}

function addTeamStats(
  players: Player[],
  participants: Player[],
  goals: number,
): Player[] {
  if (goals <= 0) return players;
  const participantIds = new Set(
    participants.map((participant) => participant.id),
  );
  const scorer = participants
    .filter(
      (participant) =>
        participant.position === "FW" || participant.position === "WG",
    )
    .sort((first, second) => second.level - first.level)[0];
  const assister = participants
    .filter(
      (participant) =>
        participant.position === "WG" && participant.id !== scorer?.id,
    )
    .sort((first, second) => second.level - first.level)[0];
  return players.map((player) => {
    if (!participantIds.has(player.id)) return player;
    if (player.id === scorer?.id)
      return { ...player, goals: player.goals + goals };
    if (player.id === assister?.id)
      return { ...player, assists: player.assists + goals };
    return player;
  });
}

function addGoalkeeperGoalsConceded(
  players: Player[],
  goalkeeperId: string | undefined,
  conceded: number,
): Player[] {
  if (!goalkeeperId || conceded === 0) return players;
  return players.map((player) =>
    player.id === goalkeeperId
      ? { ...player, goalsConceded: (player.goalsConceded || 0) + conceded }
      : player,
  );
}

function segmentGoalkeeper(
  players: Player[],
  lineup: string[],
): Player | undefined {
  return players
    .filter((player) => lineup.includes(player.id) && player.position === "GK")
    .sort((first, second) => second.level - first.level)[0];
}

function addCleanSheets(
  players: Player[],
  eligibleGoalkeeperIds: Set<string>,
): Player[] {
  return players.map((player) =>
    eligibleGoalkeeperIds.has(player.id)
      ? { ...player, cleanSheets: (player.cleanSheets || 0) + 1 }
      : player,
  );
}

function applyDisciplineUpdate(
  player: Player,
  yellows: number,
  reds: number,
): Player {
  if (!yellows && !reds) return player;
  const yellowSuspensions = Math.max(
    0,
    Math.floor((player.yellowCards + yellows) / 5) -
      Math.floor(player.yellowCards / 5),
  );
  return {
    ...player,
    yellowCards: player.yellowCards + yellows,
    redCards: player.redCards + reds,
    suspensionWeeks: Math.max(
      player.suspensionWeeks,
      yellowSuspensions,
      reds > 0 ? 2 : 0,
    ),
  };
}

function addSegmentGoals(
  players: Player[],
  segments: MatchSegment[],
  homeId: string,
  awayId: string,
  homeStartingXI: string[],
  awayStartingXI: string[],
  substitutions: MatchSubstitution[],
): Player[] {
  return segments.reduce((current, segment) => {
    const homeLineup = activeLineup(
      homeStartingXI,
      substitutions,
      homeId,
      segment.startMinute,
    );
    const awayLineup = activeLineup(
      awayStartingXI,
      substitutions,
      awayId,
      segment.startMinute,
    );
    const homePlayers = players.filter((player) =>
      homeLineup.includes(player.id),
    );
    const awayPlayers = players.filter((player) =>
      awayLineup.includes(player.id),
    );
    return addTeamStats(
      addTeamStats(current, homePlayers, segment.homeGoals),
      awayPlayers,
      segment.awayGoals,
    );
  }, players);
}

function applyResult(
  players: Player[],
  result: MatchResult,
  clubs: Club[],
  context?: EffectiveXIMap,
): Player[] {
  const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
  const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
  if (!homeId || !awayId) return players;

  const substitutions = result.substitutions || [];
  const homeStartingXI = selectParticipantIds(players, homeId, context);
  const awayStartingXI = selectParticipantIds(players, awayId, context);
  const events = result.events || [];
  const homeMinutes = participationMinutes(
    homeStartingXI,
    substitutions,
    homeId,
    events,
  );
  const awayMinutes = participationMinutes(
    awayStartingXI,
    substitutions,
    awayId,
    events,
  );
  const playedMinutes = new Map([...homeMinutes, ...awayMinutes]);
  const withAppearances = players.map((player) =>
    playedMinutes.has(player.id)
      ? {
          ...player,
          appearances: (player.appearances || 0) + 1,
          minutesPlayed:
            (player.minutesPlayed || 0) + (playedMinutes.get(player.id) || 0),
        }
      : player,
  );

  const segments = result.segments || [];
  const withGoals = events.length
    ? addEventGoals(withAppearances, events)
    : segments.length
      ? addSegmentGoals(
          withAppearances,
          segments,
          homeId,
          awayId,
          homeStartingXI,
          awayStartingXI,
          substitutions,
        )
      : addTeamStats(
          addTeamStats(
            withAppearances,
            players.filter((player) => homeMinutes.has(player.id)),
            result.homeGoals,
          ),
          players.filter((player) => awayMinutes.has(player.id)),
          result.awayGoals,
        );

  const withKeeperConceded = segments.reduce((current, segment) => {
    const homeLineup = activeLineup(
      homeStartingXI,
      substitutions,
      homeId,
      segment.startMinute,
      events,
    );
    const awayLineup = activeLineup(
      awayStartingXI,
      substitutions,
      awayId,
      segment.startMinute,
      events,
    );
    const homeKeeper = segmentGoalkeeper(players, homeLineup);
    const awayKeeper = segmentGoalkeeper(players, awayLineup);
    return addGoalkeeperGoalsConceded(
      addGoalkeeperGoalsConceded(current, homeKeeper?.id, segment.awayGoals),
      awayKeeper?.id,
      segment.homeGoals,
    );
  }, withGoals);

  if (!segments.length) {
    const homeKeeper = players
      .filter(
        (player) => homeMinutes.has(player.id) && player.position === "GK",
      )
      .sort((first, second) => second.level - first.level)[0];
    const awayKeeper = players
      .filter(
        (player) => awayMinutes.has(player.id) && player.position === "GK",
      )
      .sort((first, second) => second.level - first.level)[0];
    const withConceded = addGoalkeeperGoalsConceded(
      addGoalkeeperGoalsConceded(
        withKeeperConceded,
        homeKeeper?.id,
        result.awayGoals,
      ),
      awayKeeper?.id,
      result.homeGoals,
    );
    const cleanSheetIds = new Set<string>();
    if (homeKeeper && result.awayGoals === 0) cleanSheetIds.add(homeKeeper.id);
    if (awayKeeper && result.homeGoals === 0) cleanSheetIds.add(awayKeeper.id);
    return addCleanSheets(withConceded, cleanSheetIds);
  }

  const cleanSheetIds = new Set<string>();
  withKeeperConceded.forEach((player) => {
    const isHomePlayer = player.clubId === homeId;
    const isAwayPlayer = player.clubId === awayId;
    if (!isHomePlayer && !isAwayPlayer) return;
    const conceded = isHomePlayer ? result.awayGoals : result.homeGoals;
    if (
      player.position === "GK" &&
      (playedMinutes.get(player.id) || 0) === 90 &&
      conceded === 0
    )
      cleanSheetIds.add(player.id);
  });
  return addCleanSheets(withKeeperConceded, cleanSheetIds);
}

export function applyMatchPlayerStats(
  players: Player[],
  results: MatchResult[],
  clubs: Club[],
  context?: EffectiveXIMap,
): Player[] {
  return results.reduce(
    (current, result) => applyResult(current, result, clubs, context),
    players,
  );
}

export function applyMatchCondition(
  players: Player[],
  results: MatchResult[],
  clubs: Club[],
  context?: EffectiveXIMap,
): Player[] {
  const playedMinutes = new Map<string, number>();
  const activeClubIds = new Set<string>();

  results.forEach((result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    if (!homeId || !awayId) return;
    activeClubIds.add(homeId);
    activeClubIds.add(awayId);

    const substitutions = result.substitutions || [];
    const homeStartingXI = selectParticipantIds(players, homeId, context);
    const awayStartingXI = selectParticipantIds(players, awayId, context);
    new Map([
      ...participationMinutes(
        homeStartingXI,
        substitutions,
        homeId,
        result.events || [],
      ),
      ...participationMinutes(
        awayStartingXI,
        substitutions,
        awayId,
        result.events || [],
      ),
    ]).forEach((minutes, playerId) => playedMinutes.set(playerId, minutes));
  });

  return players.map((player) => {
    if (player.injured) {
      return {
        ...player,
        condition: Math.min(100, player.condition + 5),
        injuryWeeks: Math.max(0, player.injuryWeeks - 1),
        injured: player.injuryWeeks > 1,
      };
    }

    const minutes = playedMinutes.get(player.id) || 0;
    const fatigueRate = player.age >= 31 ? 10 : player.age >= 29 ? 9 : 8;
    const fatigue = Math.round((minutes / 90) * fatigueRate);
    const recovery =
      (activeClubIds.has(player.clubId) ? 6 : 3) +
      (player.age <= 23 ? 1 : 0) -
      (player.age >= 31 ? 2 : 0);
    const condition = Math.max(
      45,
      Math.min(
        100,
        minutes > 0 ? player.condition - fatigue : player.condition + recovery,
      ),
    );
    const injuryRisk = player.age >= 31 ? 0.18 : player.age <= 23 ? 0.08 : 0.12;
    const picksUpInjury =
      minutes > 0 && condition < 65 && Math.random() < injuryRisk;

    return {
      ...player,
      condition,
      injured: picksUpInjury,
      injuryWeeks: picksUpInjury ? 1 + Math.floor(Math.random() * 3) : 0,
    };
  });
}

export function applyMatchDiscipline(
  players: Player[],
  results: MatchResult[],
  clubs: Club[],
): Player[] {
  return results.reduce((current, result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    if (result.events?.length) {
      const yellowCards = new Map<string, number>();
      const redCards = new Map<string, number>();
      result.events
        .filter((event) => event.playerId)
        .forEach((event) => {
          const playerId = event.playerId!;
          if (event.type === "yellow-card")
            yellowCards.set(playerId, (yellowCards.get(playerId) || 0) + 1);
          if (event.type === "red-card")
            redCards.set(playerId, (redCards.get(playerId) || 0) + 1);
        });
      return current.map((player) => {
        const yellows = yellowCards.get(player.id) || 0;
        const reds = redCards.get(player.id) || 0;
        return applyDisciplineUpdate(player, yellows, reds);
      });
    }
    const updateTeam = (
      roster: Player[],
      clubId: string | undefined,
      yellows: number,
      reds: number,
    ): Player[] => {
      if (!clubId) return roster;
      const defenders = roster
        .filter(
          (player) =>
            player.clubId === clubId &&
            ["CB", "DM", "LB", "RB"].includes(player.position),
        )
        .sort((first, second) => second.level - first.level);
      return roster.map((player) =>
        player.id === defenders[0]?.id
          ? applyDisciplineUpdate(player, yellows, reds)
          : player,
      );
    };
    return updateTeam(
      updateTeam(
        current,
        homeId,
        result.homeYellowCards || 0,
        result.homeRedCards || 0,
      ),
      awayId,
      result.awayYellowCards || 0,
      result.awayRedCards || 0,
    );
  }, players);
}

export function applyMatchMorale(
  players: Player[],
  results: MatchResult[],
  clubs: Club[],
): Player[] {
  return results.reduce((current, result) => {
    const homeId = clubs.find((club) => club.name === result.homeClub)?.id;
    const awayId = clubs.find((club) => club.name === result.awayClub)?.id;
    const homeDelta =
      result.homeGoals > result.awayGoals
        ? 4
        : result.homeGoals < result.awayGoals
          ? -3
          : 1;
    const awayDelta =
      result.awayGoals > result.homeGoals
        ? 4
        : result.awayGoals < result.homeGoals
          ? -3
          : 1;
    return current.map((player) => {
      const delta =
        player.clubId === homeId
          ? homeDelta
          : player.clubId === awayId
            ? awayDelta
            : 0;
      return delta === 0
        ? player
        : {
            ...player,
            morale: Math.min(100, Math.max(0, player.morale + delta)),
          };
    });
  }, players);
}

export interface PlayerCareerTotals {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  goalsConceded: number;
}

export function playerCareerTotals(player: Player): PlayerCareerTotals {
  const history = player.seasonHistory || [];
  return {
    appearances:
      history.reduce((sum, h) => sum + h.appearances, 0) +
      (player.appearances || 0),
    goals: history.reduce((sum, h) => sum + h.goals, 0) + player.goals,
    assists: history.reduce((sum, h) => sum + h.assists, 0) + player.assists,
    cleanSheets:
      history.reduce((sum, h) => sum + h.cleanSheets, 0) +
      (player.cleanSheets || 0),
    goalsConceded:
      history.reduce((sum, h) => sum + h.goalsConceded, 0) +
      (player.goalsConceded || 0),
  };
}
