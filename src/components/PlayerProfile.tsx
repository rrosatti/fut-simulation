import { X } from 'lucide-react';
import type { Player } from '../types';
import '../player.css';

interface PlayerProfileProps { player: Player; onClose: () => void }

export function PlayerProfile({ player, onClose }: PlayerProfileProps): JSX.Element {
  const isGoalkeeper = player.position === 'GK';
  return <div className="player-profile dash-card"><div className="profile-head"><div><p className="eyebrow">PLAYER PROFILE · {player.position}</p><h2>{player.name}</h2><p>Age {player.age} · Level {player.level} · Morale {player.morale}%</p></div><button onClick={onClose}><X size={16} /></button></div><div className="profile-grid"><div><span>Appearances</span><strong>{player.appearances || 0}</strong></div><div><span>Minutes</span><strong>{player.minutesPlayed || 0}</strong></div>{isGoalkeeper ? <><div><span>Clean sheets</span><strong>{player.cleanSheets || 0}</strong></div><div><span>Goals conceded</span><strong>{player.goalsConceded || 0}</strong></div></> : <><div><span>Goals</span><strong>{player.goals}</strong></div><div><span>Assists</span><strong>{player.assists}</strong></div></>}</div><div className="profile-meta"><span>Market value £{player.marketValue}m</span><span>Salary £{player.salary}m</span><span>Contract {player.contractYearsRemaining} years</span></div></div>;
}
