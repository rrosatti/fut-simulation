import { useState } from 'react';
import { X } from 'lucide-react';
import { getPlayerGroup } from '../engine/formations';
import { mergeMatchSegments, simulateMatchSegment } from '../engine/matchSimulation';
import { MAX_SUBSTITUTIONS, getSubstitutedOffPlayerIds, selectAutomaticSubstitution } from '../engine/substitutions';
import type { Club, MatchResult, MatchSegment, MatchSubstitution, Player, TacticalStyle } from '../types';
import { ClubBadge } from './ClubBadge';
import '../match-console.css';

interface MatchConsoleProps {
  home: Club;
  away: Club;
  players: Player[];
  homeXI: string[];
  awayXI: string[];
  homeTactic: TacticalStyle;
  awayTactic: TacticalStyle;
  managedClubId: string;
  onClose: () => void;
  onComplete: (result: MatchResult) => void;
}

const PAUSE_MINUTES = [0, 45, 75, 90];

export function MatchConsole({ home, away, players, homeXI, awayXI, homeTactic, awayTactic, managedClubId, onClose, onComplete }: MatchConsoleProps): JSX.Element {
  const [minute, setMinute] = useState(0);
  const [segments, setSegments] = useState<MatchSegment[]>([]);
  const [substitutions, setSubstitutions] = useState<MatchSubstitution[]>([]);
  const [lineups, setLineups] = useState<Record<string, string[]>>({ [home.id]: homeXI, [away.id]: awayXI });
  const [outgoingPlayerId, setOutgoingPlayerId] = useState<string | null>(null);
  const [incomingPlayerId, setIncomingPlayerId] = useState<string | null>(null);

  const currentLineup = lineups[managedClubId] || [];
  const substitutedOffPlayerIds = getSubstitutedOffPlayerIds(substitutions, managedClubId);
  const sentOffPlayerIds = new Set(
    segments
      .flatMap((segment) => segment.events || [])
      .filter((event) => event.type === 'red-card')
      .map((event) => event.playerId)
      .filter((playerId): playerId is string => Boolean(playerId))
  );
  const activePlayers = players.filter((player) => Object.values(lineups).some((lineup) => lineup.includes(player.id)));
  const outgoingPlayer = players.find((player) => player.id === outgoingPlayerId) || null;
  const bench = players
    .filter((player) => player.clubId === managedClubId && !currentLineup.includes(player.id) && !substitutedOffPlayerIds.has(player.id) && !sentOffPlayerIds.has(player.id) && !player.injured && player.suspensionWeeks === 0)
    .sort((first, second) => second.level - first.level);
  const score = segments.reduce((totals, segment) => ({
    home: totals.home + segment.homeGoals,
    away: totals.away + segment.awayGoals
  }), { home: 0, away: 0 });
  const matchEvents = segments.flatMap((segment) => segment.events || []);
  const nextMinute = PAUSE_MINUTES.find((pause) => pause > minute) || 90;
  const managedSubstitutionCount = substitutions.filter((substitution) => substitution.clubId === managedClubId).length;
  const canSubstitute = minute > 0 && minute < 90 && managedSubstitutionCount < MAX_SUBSTITUTIONS;
  const substitutionReady = Boolean(outgoingPlayer && incomingPlayerId && outgoingPlayerId !== incomingPlayerId);

  const selectOutgoing = (player: Player): void => {
    setOutgoingPlayerId(player.id);
    const incoming = players.find((candidate) => candidate.id === incomingPlayerId);
    if (incoming && getPlayerGroup(incoming) !== getPlayerGroup(player)) setIncomingPlayerId(null);
  };

  const confirmSubstitution = (): void => {
    if (!canSubstitute || !substitutionReady || !outgoingPlayer || !incomingPlayerId) return;
    const incoming = players.find((player) => player.id === incomingPlayerId);
    if (!incoming || substitutedOffPlayerIds.has(incoming.id) || getPlayerGroup(incoming) !== getPlayerGroup(outgoingPlayer)) return;

    const substitution: MatchSubstitution = {
      clubId: managedClubId,
      outgoingPlayerId: outgoingPlayer.id,
      incomingPlayerId: incoming.id,
      minute
    };
    setSubstitutions((current) => [...current, substitution]);
    setLineups((current) => ({
      ...current,
      [managedClubId]: current[managedClubId].map((playerId) => playerId === outgoingPlayer.id ? incoming.id : playerId)
    }));
    setOutgoingPlayerId(null);
    setIncomingPlayerId(null);
  };

  const advance = (): void => {
    if (minute >= 90) return;
    const segment = simulateMatchSegment(home, away, activePlayers, minute, nextMinute, homeTactic, awayTactic, true);
    const nextSegments = [...segments, segment];
    let nextLineups = lineups;
    let nextSubstitutions = substitutions;

    (segment.events || [])
      .filter((event) => event.type === 'red-card' && event.playerId)
      .forEach((event) => {
        nextLineups = {
          ...nextLineups,
          [event.clubId]: (nextLineups[event.clubId] || []).filter((playerId) => playerId !== event.playerId)
        };
      });

    if (nextMinute === 45 || nextMinute === 75) {
      [home.id, away.id]
        .filter((clubId) => clubId !== managedClubId)
        .forEach((clubId) => {
          const substitution = selectAutomaticSubstitution(players, clubId, nextLineups[clubId] || [], nextMinute, nextSubstitutions);
          if (!substitution) return;
          nextSubstitutions = [...nextSubstitutions, substitution];
          nextLineups = {
            ...nextLineups,
            [clubId]: (nextLineups[clubId] || []).map((playerId) => playerId === substitution.outgoingPlayerId ? substitution.incomingPlayerId : playerId)
          };
        });
    }

    setSegments(nextSegments);
    setMinute(segment.endMinute);
    setLineups(nextLineups);
    setSubstitutions(nextSubstitutions);
  };

  const finish = (): void => {
    if (minute !== 90) return;
    onComplete(mergeMatchSegments(home, away, segments, substitutions));
  };

  return (
    <div className="match-console-overlay">
      <div className="match-console">
        <div className="match-console-head">
          <div>
            <p className="eyebrow">{minute === 90 ? 'Full-time' : minute === 0 ? 'Kick-off' : segments[segments.length - 1]?.stoppedOnRedCard ? `Red card · ${minute}'` : `Paused · ${minute}'`}</p>
            <h2>Match control</h2>
          </div>
          <button className="console-close" onClick={onClose} aria-label="Close match console"><X size={16} /></button>
        </div>

        <div className="console-scoreboard">
          <div><ClubBadge club={home} /><strong>{home.short}</strong></div>
          <b>{score.home} — {score.away}</b>
          <div><ClubBadge club={away} /><strong>{away.short}</strong></div>
        </div>

        {minute > 0 && minute < 90 && (
          <div className="console-substitution">
            <div className="substitution-head">
              <div>
                <p className="eyebrow">Substitutions</p>
                <h3>{managedSubstitutionCount}/{MAX_SUBSTITUTIONS} used</h3>
              </div>
              <span>Same positional group required</span>
            </div>
            {canSubstitute ? (
              <>
                <div className="substitution-columns">
                  <div>
                    <h4>On pitch</h4>
                    {currentLineup.map((playerId) => {
                      const player = players.find((candidate) => candidate.id === playerId);
                      if (!player) return null;
                      return <button key={player.id} className={outgoingPlayerId === player.id ? 'selected' : ''} onClick={() => selectOutgoing(player)}>{player.name}<small>{player.position}</small></button>;
                    })}
                  </div>
                  <div>
                    <h4>Bench</h4>
                    {bench.map((player) => {
                      const disabled = Boolean(outgoingPlayer && getPlayerGroup(player) !== getPlayerGroup(outgoingPlayer));
                      return <button key={player.id} className={incomingPlayerId === player.id ? 'selected' : ''} disabled={disabled} onClick={() => setIncomingPlayerId(player.id)}>{player.name}<small>{player.position}</small></button>;
                    })}
                  </div>
                </div>
                <button className="confirm-substitution" onClick={confirmSubstitution} disabled={!substitutionReady}>Confirm substitution</button>
              </>
            ) : (
              <p className="substitution-note">Your three-substitution limit has been reached.</p>
            )}
          </div>
        )}

        {matchEvents.length > 0 && (
          <div className="match-event-log">
            {matchEvents.map((event) => {
              const club = event.side === 'home' ? home : away;
              const label = event.type === 'goal'
                ? `Goal · ${event.homeScore}-${event.awayScore}`
                : event.type === 'yellow-card'
                  ? 'Yellow card'
                  : 'Red card';
              return (
                <div className={`match-event ${event.type}`} key={event.id}>
                  <span>{event.minute}'</span>
                  <div><ClubBadge club={club} small /><strong>{event.playerName || event.clubName}</strong></div>
                  <small>{label}</small>
                </div>
              );
            })}
          </div>
        )}

        {substitutions.length > 0 && (
          <div className="substitution-log">
            {substitutions.map((substitution) => {
              const incoming = players.find((player) => player.id === substitution.incomingPlayerId);
              const outgoing = players.find((player) => player.id === substitution.outgoingPlayerId);
              const clubLabel = substitution.clubId === home.id ? home.short : away.short;
              return <span key={`${substitution.minute}-${substitution.incomingPlayerId}`}>{substitution.minute}' {clubLabel} · {outgoing?.name} → {incoming?.name}</span>;
            })}
          </div>
        )}

        <div className="console-actions">
          {minute < 90
            ? <button className="primary" onClick={advance}>{minute === 0 ? 'Kick off' : `Continue to ${nextMinute}'`}</button>
            : <button className="primary" onClick={finish}>Save match result</button>}
        </div>
      </div>
    </div>
  );
}
