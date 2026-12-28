import { ArrowRight, Send } from 'lucide-react';
import type { Club, Player } from '../types';
import { ClubBadge } from './ClubBadge';
import '../transfer.css';

interface TransferMarketProps { players: Player[]; clubs: Club[]; currentClubId: string; onApproach: (player: Player) => void }

export function TransferMarket({ players, clubs, currentClubId, onApproach }: TransferMarketProps): JSX.Element {
  const targets = players.filter((player) => player.clubId !== currentClubId).slice(0, 8);
  return <div className="dash-card transfer-panel"><div className="card-head"><div><p className="eyebrow">Summer window · 14 days remaining</p><h2>Transfer market</h2></div><span className="competition">SCOUT NETWORK</span></div><div className="transfer-list">{targets.map((player) => { const club = clubs.find((item) => item.id === player.clubId); return <div className="transfer-row" key={player.id}><div className="transfer-player"><strong>{player.name}</strong><span>{player.position} · Level {player.level} {player.superstar && '· Superstar'}</span></div><div className="transfer-club"><ClubBadge club={club} small /><span>{club?.short}</span></div><span className="transfer-age">{player.age} yrs</span><strong className="transfer-value">£{player.marketValue}m</strong><button className="approach-button" onClick={() => onApproach(player)}><Send size={14} />Approach</button><ArrowRight size={15} className="transfer-arrow" /></div>; })}</div></div>;
}
