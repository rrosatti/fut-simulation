import type { Club, Player, TransferOffer, TransferOfferStatus } from '../types';
import '../transfer.css';

interface TransferInboxProps { offers: TransferOffer[]; players: Player[]; clubs: Club[]; onRespond: (offer: TransferOffer, status: TransferOfferStatus) => void }

export function TransferInbox({ offers, players, clubs, onRespond }: TransferInboxProps): JSX.Element {
  if (offers.length === 0) return <div className="dash-card transfer-inbox empty-inbox"><p className="eyebrow">NEGOTIATION LOG</p><h2>No active offers</h2><p>Approach a player to start a negotiation.</p></div>;
  return <div className="dash-card transfer-inbox"><div className="card-head"><div><p className="eyebrow">NEGOTIATION LOG</p><h2>Transfer proposals</h2></div><span className="competition">{offers.length} TOTAL</span></div>{offers.map((offer) => { const player = players.find((item) => item.id === offer.playerId); const club = clubs.find((item) => item.id === (offer.direction === 'incoming' ? offer.fromClubId : offer.toClubId)); const kind = offer.type === 'loan' ? `Loan · ${offer.durationMonths || 6} months` : 'Permanent transfer'; const incoming = offer.direction === 'incoming'; return <div className="offer-row" key={offer.id}><div><strong>{incoming ? 'Incoming: ' : ''}{player?.name || 'Unknown player'}</strong><small>{kind} · {club?.name || 'Unknown club'} · £{offer.counterAmount || offer.amount}m</small></div><span className={`offer-status ${offer.status}`}>{offer.status}</span>{incoming && offer.status === 'pending' && <div className="offer-actions"><button onClick={() => onRespond(offer, 'accepted')}>Accept</button><button onClick={() => onRespond(offer, 'countered')}>Counter</button><button onClick={() => onRespond(offer, 'rejected')}>Reject</button></div>}</div>; })}</div>;
}
