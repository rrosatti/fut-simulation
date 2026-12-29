import { useState } from 'react';
import { X } from 'lucide-react';
import { getPlayerGroup } from '../engine/formations';
import { mergeMatchSegments, simulateMatchSegment } from '../engine/matchSimulation';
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
  const activePlayers = players.filter((player) => Object.values(lineups).some((lineup) => lineup.includes(player.id)));
  const outgoingPlayer = players.find((player) => player.id === outgoingPlayerId) || null;
  const bench = players
    .filter((player) => player.clubId === managedClubId && !currentLineup.includes(player.id) && !player.injured && player.suspensionWeeks === 0)
    .sort((first, second) => second.level - first.level);
  const score = segments.reduce((totals, segment) => ({
    home: totals.home + segment.homeGoals,
    away: totals.away + segment.awayGoals
  }), { home: 0, away: 0 });
  const nextMinute = PAUSE_MINUTES.find((pause) => pause > minute) || 90;
  const canSubstitute = minute > 0 && minute < 90 && substitutions.length < 3;
  const substitutionReady = Boolean(outgoingPlayer && incomingPlayerId && outgoingPlayerId !== incomingPlayerId);

  const selectOutgoing = (player: Player): void => {
    setOutgoingPlayerId(player.id);
    const incoming = players.find((candidate) => candidate.id === incomingPlayerId);
    if (incoming && getPlayerGroup(incoming) !== getPlayerGroup(player)) setIncomingPlayerId(null);
  };

  const confirmSubstitution = (): void => {
    if (!canSubstitute || !substitutionReady || !outgoingPlayer || !incomingPlayerId) return;
    const incoming = players.find((player) => player.id === incomingPlayerId);
    if (!incoming || getPlayerGroup(incoming) !== getPlayerGroup(outgoingPlayer)) return;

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
    const segment = simulateMatchSegment(home, away, activePlayers, minute, nextMinute, homeTactic, awayTactic);
    const nextSegments = [...segments, segment];
    setSegments(nextSegments);
    setMinute(nextMinute);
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
            <p className="eyebrow">{minute === 90 ? 'Full-time' : minute === 0 ? 'Kick-off' : `Paused · ${minute}'`}</p>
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
                <h3>{substitutions.length}/3 used</h3>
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
              <p className="substitution-note">The three-substitution limit has been reached.</p>
            )}
          </div>
        )}

        {substitutions.length > 0 && (
          <div className="substitution-log">
            {substitutions.map((substitution) => {
              const incoming = players.find((player) => player.id === substitution.incomingPlayerId);
              const outgoing = players.find((player) => player.id === substitution.outgoingPlayerId);
              return <span key={`${substitution.minute}-${substitution.incomingPlayerId}`}>{substitution.minute}' {outgoing?.name} → {incoming?.name}</span>;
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
