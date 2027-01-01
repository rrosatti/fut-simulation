import type {
  Club,
  MatchEvent,
  MatchEventSide,
  MatchEventType,
  MatchResult,
  MatchSegment,
  MatchSubstitution,
  Player,
  TacticalStyle,
} from "../types";
import { FORMATION_SLOTS, playerRating, type MatchLineup } from "./formations";

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

type RandomSource = () => number;

function goalsFor(expectedGoals: number, random: RandomSource): number {
  const attempts = Math.max(1, Math.round(expectedGoals * 3));
  let goals = 0;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (random() < expectedGoals / attempts) goals += 1;
  }
  return Math.min(goals, 6);
}

export function getTeamStrength(
  club: Club,
  players: Player[] = [],
  lineup?: MatchLineup,
): number {
  const roster = players.filter(
    (player) =>
      player.clubId === club.id &&
      !player.injured &&
      player.suspensionWeeks === 0,
  );
  const removedPlayerIds = new Set(lineup?.removedPlayerIds || []);
  const lineupPlayers = lineup
    ? lineup.playerIds.map((playerId, index) => {
        const player = roster.find((candidate) => candidate.id === playerId);
        const slot = FORMATION_SLOTS[lineup.formation][index];
        if (!player || !slot || removedPlayerIds.has(playerId)) return 0;
        return playerRating(player, slot) * (0.8 + player.morale / 500);
      })
    : roster.map(
        (player) =>
          player.level * (player.condition / 100) * (0.8 + player.morale / 500),
      );
  if (lineupPlayers.length === 0) return club.level;
  const averageLevel =
    lineupPlayers.reduce((total, rating) => total + rating, 0) /
    lineupPlayers.length;
  return club.level * 0.4 + averageLevel * 0.6;
}

const tacticModifier = (tactic: TacticalStyle): number =>
  tactic === "Possession"
    ? 1
    : tactic === "Counter-Attack"
      ? 2
      : tactic === "High Press"
        ? 3
        : 0;
const possessionModifier = (tactic: TacticalStyle): number =>
  tactic === "Possession"
    ? 7
    : tactic === "Counter-Attack"
      ? -5
      : tactic === "High Press"
        ? 2
        : 0;
const shotModifier = (tactic: TacticalStyle): number =>
  tactic === "Possession"
    ? 1
    : tactic === "Counter-Attack"
      ? 2
      : tactic === "High Press"
        ? 3
        : 0;

interface PendingMatchEvent {
  type: MatchEventType;
  side: MatchEventSide;
  minute: number;
}

const eventMinute = (
  startMinute: number,
  endMinute: number,
  random: RandomSource,
): number =>
  startMinute === endMinute
    ? startMinute
    : startMinute + 1 + Math.floor(random() * (endMinute - startMinute));

const pendingEvents = (
  type: MatchEventType,
  side: MatchEventSide,
  count: number,
  startMinute: number,
  endMinute: number,
  random: RandomSource,
): PendingMatchEvent[] =>
  Array.from({ length: count }, () => ({
    type,
    side,
    minute: eventMinute(startMinute, endMinute, random),
  }));

function onPitchPlayers(
  players: Player[],
  clubId: string,
  startingXI?: string[],
  substitutions: MatchSubstitution[] = [],
  events: MatchEvent[] = [],
  minute = 90,
): Player[] {
  const squad = players.filter((player) => player.clubId === clubId);
  if (!startingXI || startingXI.length === 0) return squad;

  const redCardedIds = new Set(
    events
      .filter(
        (event) =>
          event.clubId === clubId &&
          event.type === "red-card" &&
          event.minute <= minute,
      )
      .map((event) => event.playerId)
      .filter(Boolean) as string[],
  );

  const subOffIds = new Set(
    substitutions
      .filter(
        (substitution) =>
          substitution.clubId === clubId && substitution.minute <= minute,
      )
      .map((substitution) => substitution.outgoingPlayerId),
  );

  const subOnIds = new Set(
    substitutions
      .filter(
        (substitution) =>
          substitution.clubId === clubId && substitution.minute <= minute,
      )
      .map((substitution) => substitution.incomingPlayerId),
  );

  const onPitchIds = new Set(
    [
      ...startingXI.filter(
        (id) => !redCardedIds.has(id) && !subOffIds.has(id),
      ),
      ...subOnIds,
    ].filter((id) => !redCardedIds.has(id)),
  );

  return squad.filter((player) => onPitchIds.has(player.id));
}

const buildMatchEvents = (
  home: Club,
  away: Club,
  players: Player[],
  pending: PendingMatchEvent[],
  random: RandomSource,
  lineups?: Record<string, MatchLineup>,
  substitutions: MatchSubstitution[] = [],
): MatchEvent[] => {
  let homeScore = 0;
  let awayScore = 0;
  const eventsSoFar: MatchEvent[] = [];
  return pending
    .sort(
      (first, second) =>
        first.minute - second.minute ||
        (first.type === "red-card" ? 1 : 0) -
          (second.type === "red-card" ? 1 : 0),
    )
    .map((pendingEvent, index) => {
      if (pendingEvent.type === "goal" && pendingEvent.side === "home")
        homeScore += 1;
      if (pendingEvent.type === "goal" && pendingEvent.side === "away")
        awayScore += 1;
      const club = pendingEvent.side === "home" ? home : away;
      const startingXI = lineups?.[club.id]?.playerIds;
      const onPitch = onPitchPlayers(
        players,
        club.id,
        startingXI,
        substitutions,
        eventsSoFar,
        pendingEvent.minute,
      );
      const candidates =
        onPitch.length > 0
          ? onPitch
          : players.filter((player) => player.clubId === club.id);
      const outfield = candidates.filter(
        (candidate) => candidate.position !== "GK",
      );
      const pickWeighted = (pool: Player[]): Player | undefined => {
        if (pool.length === 0) return undefined;
        const total = pool.reduce((sum, candidate) => sum + candidate.level, 0);
        let roll = random() * total;
        for (const candidate of pool) {
          roll -= candidate.level;
          if (roll <= 0) return candidate;
        }
        return pool[pool.length - 1];
      };
      const fromPositions = (positions: string[]): Player[] =>
        outfield.filter((candidate) => positions.includes(candidate.position));

      let player: Player | undefined;
      if (pendingEvent.type === "goal") {
        player =
          pickWeighted(fromPositions(["FW", "WG"])) ||
          pickWeighted(outfield) ||
          candidates[0];
      } else {
        player =
          pickWeighted(fromPositions(["CB", "DM", "LB", "RB", "MD"])) ||
          pickWeighted(outfield) ||
          candidates[0];
      }

      const assist =
        pendingEvent.type === "goal" && player
          ? pickWeighted(
              outfield.filter(
                (candidate) =>
                  candidate.id !== player.id &&
                  ["WG", "MD", "FW", "DM"].includes(candidate.position),
              ),
            ) ||
            pickWeighted(
              outfield.filter((candidate) => candidate.id !== player.id),
            )
          : undefined;

      const ev: MatchEvent = {
        id: `event-${pendingEvent.minute}-${pendingEvent.side}-${pendingEvent.type}-${index}`,
        minute: pendingEvent.minute,
        type: pendingEvent.type,
        side: pendingEvent.side,
        clubId: club.id,
        clubName: club.name,
        playerId: player?.id,
        playerName: player?.name,
        assistPlayerId: assist?.id,
        assistPlayerName: assist?.name,
        homeScore,
        awayScore,
      };
      eventsSoFar.push(ev);
      return ev;
    });
};

export function simulateMatch(
  home: Club,
  away: Club,
  players: Player[] = [],
  homeTactic: TacticalStyle = "Balanced",
  awayTactic: TacticalStyle = "Balanced",
  lineups?: Record<string, MatchLineup>,
  managedClubId?: string,
  difficultyDelta = 0,
  substitutions?: MatchSubstitution[],
  simplify = false,
): MatchResult {
  const result = mergeMatchSegments(home, away, [
    simulateMatchSegment(
      home,
      away,
      players,
      0,
      90,
      homeTactic,
      awayTactic,
      false,
      Math.random,
      lineups,
      managedClubId,
      difficultyDelta,
      substitutions,
      simplify,
    ),
  ]);
  return simplify
    ? { ...result, events: [], substitutions: [], segments: [] }
    : result;
}

export function simulateMatchSegment(
  home: Club,
  away: Club,
  players: Player[],
  startMinute: number,
  endMinute: number,
  homeTactic: TacticalStyle = "Balanced",
  awayTactic: TacticalStyle = "Balanced",
  stopOnRedCard = false,
  random: RandomSource = Math.random,
  lineups?: Record<string, MatchLineup>,
  managedClubId?: string,
  difficultyDelta = 0,
  substitutions: MatchSubstitution[] = [],
  simplify = false,
): MatchSegment {
  const minutes = endMinute - startMinute;
  const fraction = minutes / 90;
  const homeBonus = home.id !== managedClubId ? difficultyDelta : 0;
  const awayBonus = away.id !== managedClubId ? difficultyDelta : 0;
  const homeStrength =
    getTeamStrength(home, players, lineups?.[home.id]) +
    4 +
    tacticModifier(homeTactic) +
    homeBonus;
  const awayStrength =
    getTeamStrength(away, players, lineups?.[away.id]) +
    tacticModifier(awayTactic) +
    awayBonus;
  const homeShare = homeStrength / (homeStrength + awayStrength);
  const homeGoals = goalsFor(
    clamp(0.55 + homeShare * 1.55, 0.65, 2.45) * fraction,
    random,
  );
  const awayGoals = goalsFor(
    clamp(0.35 + (1 - homeShare) * 1.35, 0.45, 2.05) * fraction,
    random,
  );
  const homePossession = clamp(
    Math.round(
      45 +
        (home.level - away.level) * 0.22 +
        4 +
        possessionModifier(homeTactic) -
        possessionModifier(awayTactic),
    ),
    30,
    70,
  );
  const pending = [
    ...pendingEvents("goal", "home", homeGoals, startMinute, endMinute, random),
    ...pendingEvents("goal", "away", awayGoals, startMinute, endMinute, random),
    ...pendingEvents(
      "yellow-card",
      "home",
      Math.floor(random() * 3 * fraction),
      startMinute,
      endMinute,
      random,
    ),
    ...pendingEvents(
      "yellow-card",
      "away",
      Math.floor(random() * 3 * fraction),
      startMinute,
      endMinute,
      random,
    ),
    ...pendingEvents(
      "red-card",
      "home",
      random() < 0.04 * fraction ? 1 : 0,
      startMinute,
      endMinute,
      random,
    ),
    ...pendingEvents(
      "red-card",
      "away",
      random() < 0.04 * fraction ? 1 : 0,
      startMinute,
      endMinute,
      random,
    ),
    ...pendingEvents(
      "foul",
      "home",
      Math.round((6 + random() * 8) * fraction),
      startMinute,
      endMinute,
      random,
    ),
    ...pendingEvents(
      "foul",
      "away",
      Math.round((6 + random() * 8) * fraction),
      startMinute,
      endMinute,
      random,
    ),
  ].sort(
    (first, second) =>
      first.minute - second.minute ||
      (first.type === "red-card" ? 1 : 0) -
        (second.type === "red-card" ? 1 : 0),
  );
  const firstRedCardIndex = stopOnRedCard
    ? pending.findIndex((event) => event.type === "red-card")
    : -1;
  const visibleEvents =
    firstRedCardIndex >= 0 ? pending.slice(0, firstRedCardIndex + 1) : pending;
  const actualEndMinute =
    firstRedCardIndex >= 0 ? pending[firstRedCardIndex].minute : endMinute;
  const events = simplify
    ? []
    : buildMatchEvents(
        home,
        away,
        players,
        visibleEvents,
        random,
        lineups,
        substitutions,
      );
  const actualFraction = (actualEndMinute - startMinute) / 90;
  const segmentHomeGoals = visibleEvents.filter(
    (e) => e.type === "goal" && e.side === "home",
  ).length;
  const segmentAwayGoals = visibleEvents.filter(
    (e) => e.type === "goal" && e.side === "away",
  ).length;
  const homeYellowCards = visibleEvents.filter(
    (e) => e.type === "yellow-card" && e.side === "home",
  ).length;
  const awayYellowCards = visibleEvents.filter(
    (e) => e.type === "yellow-card" && e.side === "away",
  ).length;
  const homeRedCards = visibleEvents.filter(
    (e) => e.type === "red-card" && e.side === "home",
  ).length;
  const awayRedCards = visibleEvents.filter(
    (e) => e.type === "red-card" && e.side === "away",
  ).length;

  return {
    homeClub: home.name,
    awayClub: away.name,
    startMinute,
    endMinute: actualEndMinute,
    homeGoals: segmentHomeGoals,
    awayGoals: segmentAwayGoals,
    homeShots: Math.max(
      1,
      Math.round(
        (7 +
          Math.floor(random() * 10) +
          segmentHomeGoals * 2 +
          shotModifier(homeTactic)) *
          actualFraction,
      ),
    ),
    awayShots: Math.max(
      1,
      Math.round(
        (6 +
          Math.floor(random() * 9) +
          segmentAwayGoals * 2 +
          shotModifier(awayTactic)) *
          actualFraction,
      ),
    ),
    homePossession,
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards,
    events,
    stoppedOnRedCard: firstRedCardIndex >= 0,
  };
}

export function mergeMatchSegments(
  home: Club,
  away: Club,
  segments: MatchSegment[],
  substitutions: MatchSubstitution[] = [],
): MatchResult {
  if (segments.length === 0)
    throw new Error("A match requires at least one segment.");
  const totalMinutes = segments.reduce(
    (total, segment) => total + segment.endMinute - segment.startMinute,
    0,
  );
  const totals = segments.reduce(
    (current, segment) => ({
      homeGoals: current.homeGoals + segment.homeGoals,
      awayGoals: current.awayGoals + segment.awayGoals,
      homeShots: current.homeShots + segment.homeShots,
      awayShots: current.awayShots + segment.awayShots,
      homePossession:
        current.homePossession +
        segment.homePossession * (segment.endMinute - segment.startMinute),
      homeYellowCards: current.homeYellowCards + segment.homeYellowCards,
      awayYellowCards: current.awayYellowCards + segment.awayYellowCards,
      homeRedCards: current.homeRedCards + segment.homeRedCards,
      awayRedCards: current.awayRedCards + segment.awayRedCards,
    }),
    {
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      homePossession: 0,
      homeYellowCards: 0,
      awayYellowCards: 0,
      homeRedCards: 0,
      awayRedCards: 0,
    },
  );
  const homePossession = Math.round(totals.homePossession / totalMinutes);
  return {
    homeClub: home.name,
    awayClub: away.name,
    homeClubId: home.id,
    awayClubId: away.id,
    homeGoals: totals.homeGoals,
    awayGoals: totals.awayGoals,
    homeShots: totals.homeShots,
    awayShots: totals.awayShots,
    possession: [homePossession, 100 - homePossession],
    homeYellowCards: totals.homeYellowCards,
    awayYellowCards: totals.awayYellowCards,
    homeRedCards: totals.homeRedCards,
    awayRedCards: totals.awayRedCards,
    substitutions,
    segments,
    events: segments.flatMap((segment) => segment.events || []),
  };
}
