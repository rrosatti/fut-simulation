import { Search } from 'lucide-react';
import type { Club, Player, Scout } from '../types';
import { formatMoneyMillions } from '../format';
import { ClubBadge } from './ClubBadge';
import '../scouting.css';

interface ScoutPanelProps {
  scouts: Scout[];
  candidates: Scout[];
  players: Player[];
  clubs: Club[];
  currentClub: Club;
  ignoredPlayerIds: string[];
  onPlayerSelect: (player: Player) => void;
  onAssign: (scoutId: string, league: string) => void;
  onHire: (scout: Scout) => void;
  onFire: (scoutId: string) => void;
}

export function ScoutPanel({ scouts, candidates, players, clubs, currentClub, ignoredPlayerIds, onPlayerSelect, onAssign, onHire, onFire }: ScoutPanelProps): JSX.Element {
  const recommendations = players
    .filter((player) => player.clubId !== currentClub.id && player.level >= currentClub.level - 4 && !ignoredPlayerIds.includes(player.id))
    .slice(0, 6);
  const availableCandidates = candidates.filter((candidate) => !scouts.some((scout) => scout.id === candidate.id));
  const scoutingFull = scouts.length >= 5;
  return <div className="scouting-stack">
    <div className="scout-header">
      <div>
        <p className="eyebrow">Scouting department · {scouts.length}/5 scouts</p>
        <h2>Find the next difference-maker</h2>
        <p>Assign scouts to a league and receive a shortlist of players who could improve the squad.</p>
      </div>
      <Search size={34} />
    </div>
    <div className="scout-grid">
      {scouts.map((scout) => <div className="scout-card" key={scout.id}>
        <div className="scout-avatar">{scout.name.split(' ').map((part) => part[0]).join('')}</div>
        <div>
          <strong>{scout.name}</strong>
          <span>Level {scout.level} · {formatMoneyMillions(scout.salary)} per season</span>
        </div>
        <div className="scout-controls">
          <select value={scout.assignedLeague} onChange={(event) => onAssign(scout.id, event.target.value)}>
            <option>England</option><option>Spain</option><option>Germany</option><option>France</option><option>Italy</option><option>Brazil</option><option>Portugal</option>
          </select>
          <button onClick={() => onFire(scout.id)}>Fire</button>
        </div>
      </div>)}
    </div>
    <div className="dash-card scout-report">
      <div className="card-head">
        <div><p className="eyebrow">Scout market</p><h2>Available scouts</h2></div>
        <span className="competition">{scoutingFull ? 'DEPARTMENT FULL' : 'HIRING OPEN'}</span>
      </div>
      {availableCandidates.length ? <div className="scout-grid candidate-grid">
        {availableCandidates.map((candidate) => {
          const appointmentFee = Math.round(candidate.salary * 0.75 * 100) / 100;
          return <div className="scout-card candidate" key={candidate.id}>
            <div className="scout-avatar">{candidate.name.split(' ').map((part) => part[0]).join('')}</div>
            <div>
              <strong>{candidate.name}</strong>
              <span>Level {candidate.level} · {formatMoneyMillions(candidate.salary)} per season</span>
            </div>
            <div className="scout-controls">
              <button disabled={scoutingFull} onClick={() => onHire(candidate)}>Hire</button>
              <small>Appointment fee {formatMoneyMillions(appointmentFee)}</small>
            </div>
          </div>;
        })}
      </div> : <p className="scout-empty">No more scouts are available in this market.</p>}
    </div>
    <div className="dash-card scout-report">
      <div className="card-head">
        <div><p className="eyebrow">Latest report · {scouts[0]?.assignedLeague || 'England'}</p><h2>Recommended targets</h2></div>
        <span className="competition">SCOUT REPORT</span>
      </div>
      {recommendations.map((player) => {
        const club = clubs.find((item) => item.id === player.clubId);
        return <div className="scout-target" key={player.id}>
          <ClubBadge club={club} small />
          <button className="scout-target-details" onClick={() => onPlayerSelect(player)}>
            <strong>{player.name}</strong>
            <span>{player.position} · {player.age} years · Level {player.level}</span>
          </button>
          <b>{formatMoneyMillions(player.marketValue)}</b>
        </div>;
      })}
      {recommendations.length === 0 && <p className="scout-empty">No unignored targets match your current scouting criteria.</p>}
    </div>
  </div>;
}
