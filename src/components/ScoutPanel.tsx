import { Search } from 'lucide-react';
import type { Club, Player, Scout } from '../types';
import { ClubBadge } from './ClubBadge';
import '../scouting.css';

interface ScoutPanelProps { scouts: Scout[]; players: Player[]; clubs: Club[]; currentClub: Club; onAssign: (scoutId: string, league: string) => void }

export function ScoutPanel({ scouts, players, clubs, currentClub, onAssign }: ScoutPanelProps): JSX.Element {
  const recommendations = players.filter((player) => player.clubId !== currentClub.id && player.level >= currentClub.level - 4).slice(0, 6);
  return <div className="scouting-stack"><div className="scout-header"><div><p className="eyebrow">Scouting department · {scouts.length}/5 scouts</p><h2>Find the next difference-maker</h2><p>Assign scouts to a league and receive a shortlist of players who could improve the squad.</p></div><Search size={34} /></div><div className="scout-grid">{scouts.map((scout) => <div className="scout-card" key={scout.id}><div className="scout-avatar">{scout.name.split(' ').map((part) => part[0]).join('')}</div><div><strong>{scout.name}</strong><span>Level {scout.level} scout</span></div><select value={scout.assignedLeague} onChange={(event) => onAssign(scout.id, event.target.value)}><option>England</option><option>Spain</option><option>Germany</option><option>France</option><option>Italy</option><option>Brazil</option><option>Portugal</option></select></div>)}</div><div className="dash-card scout-report"><div className="card-head"><div><p className="eyebrow">Latest report · {scouts[0]?.assignedLeague || 'England'}</p><h2>Recommended targets</h2></div><span className="competition">SCOUT REPORT</span></div>{recommendations.map((player) => { const club = clubs.find((item) => item.id === player.clubId); return <div className="scout-target" key={player.id}><ClubBadge club={club} small /><div><strong>{player.name}</strong><span>{player.position} · {player.age} years · Level {player.level}</span></div><b>£{player.marketValue}m</b></div>; })}</div></div>;
}
