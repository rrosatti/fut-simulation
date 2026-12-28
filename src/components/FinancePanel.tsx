import { CircleDollarSign, Landmark, Ticket, TrendingUp } from 'lucide-react';
import type { Club, Player } from '../types';
import '../finance.css';

interface FinancePanelProps { club: Club; players: Player[] }

export function FinancePanel({ club, players }: FinancePanelProps): JSX.Element {
  const wages = players.reduce((total, player) => total + player.salary, 0);
  const attendance = Math.round(club.capacity * 0.78);
  const ticketRevenue = Math.round(attendance * 32 / 1000 * 10) / 10;
  const upgradeCost = Math.round((club.capacity * 0.15) / 1000 * 10) / 10;
  return <div className="finance-stack"><div className="finance-hero"><div><p className="eyebrow">Club finances · {club.name}</p><h2>Financial overview</h2><p>Keep the club healthy while building a team that can compete.</p></div><div className="finance-balance"><small>AVAILABLE BUDGET</small><strong>£{club.budget}m</strong></div></div><div className="finance-grid"><div className="finance-card"><CircleDollarSign size={18} /><span>Weekly wage bill</span><strong>£{Math.round(wages * 10) / 10}m</strong><small>Based on {players.length} first-team players</small></div><div className="finance-card"><Ticket size={18} /><span>Matchday ticket revenue</span><strong>£{ticketRevenue}k</strong><small>{attendance.toLocaleString()} projected attendance</small></div><div className="finance-card"><Landmark size={18} /><span>Stadium capacity</span><strong>{club.capacity.toLocaleString()}</strong><small>{club.stadium}</small></div><div className="finance-card"><TrendingUp size={18} /><span>Next upgrade</span><strong>£{upgradeCost}m</strong><small>+15% capacity estimate</small></div></div><div className="dash-card finance-breakdown"><div className="card-head"><div><p className="eyebrow">Season forecast</p><h2>Income and costs</h2></div><span className="competition">ESTIMATE</span></div><div className="finance-lines"><div><span>Matchday income</span><b className="positive">+£{Math.round(ticketRevenue * 19 / 10) / 10}m</b></div><div><span>Player wages</span><b className="negative">-£{Math.round(wages * 52 * 10) / 10}m</b></div><div><span>Projected operating balance</span><b>£{Math.round((club.budget + ticketRevenue * 19 / 10 - wages * 52) * 10) / 10}m</b></div></div></div></div>;
}
