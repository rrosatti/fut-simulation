import { ArrowRight, Trophy } from 'lucide-react';
import { ClubBadge } from './ClubBadge';
import type { Club, CupMatch } from '../types';
import '../cup.css';

interface CupBracketProps { matches: CupMatch[]; clubs: Club[]; onSimulate: () => void }

export function CupBracket({ matches, clubs, onSimulate }: CupBracketProps): JSX.Element {
  const label = (clubId?: string, fallback?: string): JSX.Element => { const club = clubs.find((item) => item.id === clubId); return club ? <span className="cup-team"><ClubBadge club={club} small />{club.name}</span> : <span className="cup-team pending">{fallback}</span>; };
  return <div className="dash-card cup-panel"><div className="card-head"><div><p className="eyebrow">Domestic cup · knockout draw</p><h2><Trophy size={18} /> Cup bracket</h2></div><button className="advance-button" onClick={onSimulate}>Simulate cup round <ArrowRight size={15} /></button></div><div className="cup-rounds">{(['Quarter-final', 'Semi-final', 'Final'] as const).map((round) => <div className="cup-round" key={round}><p className="eyebrow">{round}</p>{matches.filter((match) => match.round === round).map((match) => <div className="cup-match" key={match.id}>{label(match.homeClubId, match.homeLabel)}<span>{match.status === 'played' ? `${match.homeGoals} — ${match.awayGoals}` : 'vs'}</span>{label(match.awayClubId, match.awayLabel)}</div>)}</div>)}</div></div>;
}
