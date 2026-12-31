import { useRef, useState } from "react";
import { X } from "lucide-react";
import { getPlayerGroup } from "../engine/formations";
import {
  mergeMatchSegments,
  simulateMatchSegment,
} from "../engine/matchSimulation";
import {
  MAX_SUBSTITUTIONS,
  getSubstitutedOffPlayerIds,
  selectAutomaticSubstitution,
} from "../engine/substitutions";
import type {
  Club,
  Formation,
  MatchEventType,
  MatchResult,
  MatchSegment,
  MatchSubstitution,
  Player,
  TacticalStyle,
} from "../types";
import { ClubBadge } from "./ClubBadge";
import "../match-console.css";

interface MatchConsoleProps {
  home: Club;
  away: Club;
  players: Player[];
  homeXI: string[];
  awayXI: string[];
  homeFormation: Formation;
  awayFormation: Formation;
  homeTactic: TacticalStyle;
  awayTactic: TacticalStyle;
  managedClubId: string;
  difficultyDelta?: number;
  onClose: () => void;
  onComplete: (result: MatchResult) => void;
}

const PAUSE_MINUTES = [0, 45, 75, 90];

const countPlayerEvents = (
  events: MatchSegment["events"],
  playerId: string,
  type: MatchEventType,
  property: "playerId" | "assistPlayerId" = "playerId",
): number =>
  (events || []).filter(
    (event) => event.type === type && event[property] === playerId,
  ).length;

export function MatchConsole({
  home,
  away,
  players,
  homeXI,
  awayXI,
  homeFormation,
  awayFormation,
  homeTactic,
  awayTactic,
  managedClubId,
  difficultyDelta = 0,
  onClose,
  onComplete,
}: MatchConsoleProps): JSX.Element {
  const panel = useRef<HTMLDivElement>(null);
  const [minute, setMinute] = useState(0);
  const [segments, setSegments] = useState<MatchSegment[]>([]);
  const [substitutions, setSubstitutions] = useState<MatchSubstitution[]>([]);
  const [lineups, setLineups] = useState<Record<string, string[]>>({
    [home.id]: homeXI,
    [away.id]: awayXI,
  });
  const [outgoingPlayerId, setOutgoingPlayerId] = useState<string | null>(null);
  const [incomingPlayerId, setIncomingPlayerId] = useState<string | null>(null);

  const sentOffByClub: Record<string, Set<string>> = {
    [home.id]: new Set(),
    [away.id]: new Set(),
  };
  segments
    .flatMap((segment) => segment.events || [])
    .filter((event) => event.type === "red-card" && event.playerId)
    .forEach((event) => sentOffByClub[event.clubId]?.add(event.playerId!));
  const activeLineups: Record<string, string[]> = {
    [home.id]: (lineups[home.id] || []).filter(
      (playerId) => !sentOffByClub[home.id].has(playerId),
    ),
    [away.id]: (lineups[away.id] || []).filter(
      (playerId) => !sentOffByClub[away.id].has(playerId),
    ),
  };
  const currentLineup = activeLineups[managedClubId] || [];
  const sentOffForManagedClub = sentOffByClub[managedClubId] || new Set();
  const substitutedOffPlayerIds = getSubstitutedOffPlayerIds(
    substitutions,
    managedClubId,
  );
  const activePlayers = players.filter((player) =>
    Object.values(activeLineups).some((lineup) => lineup.includes(player.id)),
  );
  const outgoingPlayer =
    players.find((player) => player.id === outgoingPlayerId) || null;
  const bench = players
    .filter(
      (player) =>
        player.clubId === managedClubId &&
        !currentLineup.includes(player.id) &&
        !substitutedOffPlayerIds.has(player.id) &&
        !sentOffForManagedClub.has(player.id) &&
        !player.injured &&
        player.suspensionWeeks === 0,
    )
    .sort((first, second) => second.level - first.level);
  const score = segments.reduce(
    (totals, segment) => ({
      home: totals.home + segment.homeGoals,
      away: totals.away + segment.awayGoals,
    }),
    { home: 0, away: 0 },
  );
  const matchEvents = segments.flatMap((segment) => segment.events || []);
  const nextMinute = PAUSE_MINUTES.find((pause) => pause > minute) || 90;
  const managedSubstitutionCount = substitutions.filter(
    (substitution) => substitution.clubId === managedClubId,
  ).length;
  const canSubstitute =
    minute > 0 && minute < 90 && managedSubstitutionCount < MAX_SUBSTITUTIONS;
  const substitutionReady = Boolean(
    outgoingPlayer && incomingPlayerId && outgoingPlayerId !== incomingPlayerId,
  );
  const playerStats = players
    .filter((player) => player.clubId === managedClubId)
    .map((player) => {
      const sentOffEvent = matchEvents.find(
        (event) => event.type === "red-card" && event.playerId === player.id,
      );
      const playerSubstitution = substitutions.find(
        (substitution) =>
          substitution.clubId === managedClubId &&
          (substitution.outgoingPlayerId === player.id ||
            substitution.incomingPlayerId === player.id),
      );
      const minutes = sentOffEvent
        ? sentOffEvent.minute
        : playerSubstitution?.outgoingPlayerId === player.id
          ? playerSubstitution.minute
          : playerSubstitution?.incomingPlayerId === player.id
            ? Math.max(0, minute - playerSubstitution.minute)
            : (activeLineups[managedClubId] || []).includes(player.id)
              ? minute
              : 0;
      const status = sentOffEvent
        ? "Sent off"
        : playerSubstitution?.outgoingPlayerId === player.id
          ? "Subbed off"
          : currentLineup.includes(player.id)
            ? "On pitch"
            : player.injured || player.suspensionWeeks > 0
              ? "Unavailable"
              : "Bench";
      return {
        player,
        minutes,
        goals: countPlayerEvents(matchEvents, player.id, "goal"),
        assists: countPlayerEvents(
          matchEvents,
          player.id,
          "goal",
          "assistPlayerId",
        ),
        fouls: countPlayerEvents(matchEvents, player.id, "foul"),
        yellowCards: countPlayerEvents(matchEvents, player.id, "yellow-card"),
        redCards: countPlayerEvents(matchEvents, player.id, "red-card"),
        fitness: Math.max(50, Math.round(player.condition - minutes * 0.1)),
        status,
      };
    })
    .sort((first, second) => {
      const rank = (status: string): number =>
        status === "On pitch"
          ? 0
          : status === "Bench"
            ? 1
            : status === "Subbed off"
              ? 2
              : status === "Sent off"
                ? 3
                : 4;
      return (
        rank(first.status) - rank(second.status) ||
        second.player.level - first.player.level
      );
    });

  const selectOutgoing = (player: Player): void => {
    setOutgoingPlayerId(player.id);
    const incoming = players.find(
      (candidate) => candidate.id === incomingPlayerId,
    );
    if (incoming && getPlayerGroup(incoming) !== getPlayerGroup(player))
      setIncomingPlayerId(null);
  };

  const confirmSubstitution = (): void => {
    if (
      !canSubstitute ||
      !substitutionReady ||
      !outgoingPlayer ||
      !incomingPlayerId
    )
      return;
    const incoming = players.find((player) => player.id === incomingPlayerId);
    if (
      !incoming ||
      substitutedOffPlayerIds.has(incoming.id) ||
      getPlayerGroup(incoming) !== getPlayerGroup(outgoingPlayer)
    )
      return;

    const substitution: MatchSubstitution = {
      clubId: managedClubId,
      outgoingPlayerId: outgoingPlayer.id,
      incomingPlayerId: incoming.id,
      minute,
    };
    setSubstitutions((current) => [...current, substitution]);
    setLineups((current) => ({
      ...current,
      [managedClubId]: current[managedClubId].map((playerId) =>
        playerId === outgoingPlayer.id ? incoming.id : playerId,
      ),
    }));
    setOutgoingPlayerId(null);
    setIncomingPlayerId(null);
  };

  const advance = (): void => {
    if (minute >= 90) return;
    const matchLineups = {
      [home.id]: {
        formation: homeFormation,
        playerIds: lineups[home.id] || [],
        removedPlayerIds: [...sentOffByClub[home.id]],
      },
      [away.id]: {
        formation: awayFormation,
        playerIds: lineups[away.id] || [],
        removedPlayerIds: [...sentOffByClub[away.id]],
      },
    };
    const segment = simulateMatchSegment(
      home,
      away,
      activePlayers,
      minute,
      nextMinute,
      homeTactic,
      awayTactic,
      true,
      Math.random,
      matchLineups,
      managedClubId,
      difficultyDelta,
    );
    const nextSegments = [...segments, segment];
    let nextLineups = lineups;
    let nextSubstitutions = substitutions;

    (segment.events || [])
      .filter((event) => event.type === "red-card" && event.playerId)
      .forEach((event) => {
        sentOffByClub[event.clubId]?.add(event.playerId!);
      });

    if (segment.endMinute === 45 || segment.endMinute === 75) {
      [home.id, away.id]
        .filter((clubId) => clubId !== managedClubId)
        .forEach((clubId) => {
          const activeClubLineup = (nextLineups[clubId] || []).filter(
            (playerId) => !sentOffByClub[clubId].has(playerId),
          );
          const substitution = selectAutomaticSubstitution(
            players.filter((player) => !sentOffByClub[clubId].has(player.id)),
            clubId,
            activeClubLineup,
            segment.endMinute,
            nextSubstitutions,
          );
          if (!substitution) return;
          nextSubstitutions = [...nextSubstitutions, substitution];
          nextLineups = {
            ...nextLineups,
            [clubId]: (nextLineups[clubId] || []).map((playerId) =>
              playerId === substitution.outgoingPlayerId
                ? substitution.incomingPlayerId
                : playerId,
            ),
          };
        });
    }

    setOutgoingPlayerId(null);
    setIncomingPlayerId(null);
    panel.current?.scrollTo(0, 0);
    setSegments(nextSegments);
    setMinute(segment.endMinute);
    setLineups(nextLineups);
    setSubstitutions(nextSubstitutions);
  };

  const finish = (): void => {
    if (minute !== 90) return;
    onComplete(mergeMatchSegments(home, away, segments, substitutions));
  };

  const requestClose = (): void => {
    if (
      segments.length > 0 &&
      !window.confirm(
        "Abandon this match? The result so far will be discarded and the matchday will not advance.",
      )
    )
      return;
    onClose();
  };

  return (
    <div className="match-console-overlay">
      <div className="match-console" ref={panel}>
        <div className="match-console-head">
          <div>
            <p className="eyebrow">
              {minute === 90
                ? "Full-time"
                : minute === 0
                  ? "Kick-off"
                  : segments[segments.length - 1]?.stoppedOnRedCard
                    ? `Red card · ${minute}'`
                    : minute === 45
                      ? "Half-time"
                      : `Paused · ${minute}'`}
            </p>
            <h2>Match control</h2>
          </div>
          <button
            className="console-close"
            onClick={requestClose}
            aria-label="Close match console"
          >
            <X size={16} />
          </button>
        </div>

        <div className="console-scoreboard">
          <div>
            <ClubBadge club={home} />
            <strong>{home.short}</strong>
          </div>
          <b>
            {score.home} — {score.away}
          </b>
          <div>
            <ClubBadge club={away} />
            <strong>{away.short}</strong>
          </div>
        </div>

        {minute > 0 && minute < 90 && (
          <div className="console-substitution">
            <div className="substitution-head">
              <div>
                <p className="eyebrow">
                  {minute === 45 ? "Half-time substitutions" : "Substitutions"}
                </p>
                <h3>
                  {managedSubstitutionCount}/{MAX_SUBSTITUTIONS} used
                </h3>
              </div>
              <span>Same positional group required</span>
            </div>
            {canSubstitute ? (
              <>
                <div className="substitution-columns">
                  <div>
                    <h4>On pitch</h4>
                    {currentLineup.map((playerId) => {
                      const player = players.find(
                        (candidate) => candidate.id === playerId,
                      );
                      if (!player) return null;
                      return (
                        <button
                          key={player.id}
                          className={
                            outgoingPlayerId === player.id ? "selected" : ""
                          }
                          onClick={() => selectOutgoing(player)}
                        >
                          {player.name}
                          <small>{player.position}</small>
                        </button>
                      );
                    })}
                  </div>
                  <div>
                    <h4>Bench</h4>
                    {bench.map((player) => {
                      const disabled = Boolean(
                        outgoingPlayer &&
                        getPlayerGroup(player) !==
                          getPlayerGroup(outgoingPlayer),
                      );
                      return (
                        <button
                          key={player.id}
                          className={
                            incomingPlayerId === player.id ? "selected" : ""
                          }
                          disabled={disabled}
                          onClick={() => setIncomingPlayerId(player.id)}
                        >
                          {player.name}
                          <small>{player.position}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  className="confirm-substitution"
                  onClick={confirmSubstitution}
                  disabled={!substitutionReady}
                >
                  Confirm substitution
                </button>
              </>
            ) : (
              <p className="substitution-note">
                You have used all {MAX_SUBSTITUTIONS} substitutions.
              </p>
            )}
          </div>
        )}

        <div className="console-player-stats">
          <div className="substitution-head">
            <div>
              <p className="eyebrow">
                Player stats ·{" "}
                {managedClubId === home.id ? home.short : away.short}
              </p>
              <h3>Live match tracker</h3>
            </div>
            <span>{minute}'</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Pos</th>
                <th>Min</th>
                <th>G</th>
                <th>A</th>
                <th>Fouls</th>
                <th>Y</th>
                <th>R</th>
                <th>Fitness</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {playerStats.map((stat) => (
                <tr
                  key={stat.player.id}
                  className={`player-status ${stat.status.toLowerCase().replace(" ", "-")}`}
                >
                  <td>{stat.player.name}</td>
                  <td>{stat.player.position}</td>
                  <td>{stat.minutes}'</td>
                  <td>{stat.goals}</td>
                  <td>{stat.assists}</td>
                  <td>{stat.fouls}</td>
                  <td>{stat.yellowCards}</td>
                  <td>{stat.redCards}</td>
                  <td>{stat.fitness}%</td>
                  <td>{stat.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {matchEvents.length > 0 && (
          <div className="match-event-log">
            {[...matchEvents].reverse().map((event) => {
              const club = event.side === "home" ? home : away;
              const label =
                event.type === "goal"
                  ? `Goal · ${event.homeScore}-${event.awayScore}${event.assistPlayerName ? ` · assist ${event.assistPlayerName}` : ""}`
                  : event.type === "yellow-card"
                    ? "Yellow card"
                    : event.type === "foul"
                      ? "Foul"
                      : "Red card";
              return (
                <div className={`match-event ${event.type}`} key={event.id}>
                  <span>{event.minute}'</span>
                  <div>
                    <ClubBadge club={club} small />
                    <strong>{event.playerName || event.clubName}</strong>
                  </div>
                  <small>{label}</small>
                </div>
              );
            })}
          </div>
        )}

        {substitutions.length > 0 && (
          <div className="substitution-log">
            {substitutions.map((substitution) => {
              const incoming = players.find(
                (player) => player.id === substitution.incomingPlayerId,
              );
              const outgoing = players.find(
                (player) => player.id === substitution.outgoingPlayerId,
              );
              const clubLabel =
                substitution.clubId === home.id ? home.short : away.short;
              return (
                <span
                  key={`${substitution.minute}-${substitution.incomingPlayerId}`}
                >
                  {substitution.minute}' {clubLabel} · {outgoing?.name} →{" "}
                  {incoming?.name}
                </span>
              );
            })}
          </div>
        )}

        <div className="console-actions">
          {minute < 90 ? (
            <button className="primary" onClick={advance}>
              {minute === 0
                ? "Kick off"
                : minute === 45
                  ? "Start second half"
                  : `Continue to ${nextMinute}'`}
            </button>
          ) : (
            <button className="primary" onClick={finish}>
              Save match result
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
