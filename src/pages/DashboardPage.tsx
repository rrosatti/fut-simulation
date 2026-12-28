import { useState } from 'react';
import { ArrowRight, CalendarDays, CircleDollarSign, LayoutDashboard, Shield, Users, X, type LucideIcon } from 'lucide-react';
import { ClubBadge } from '../components/ClubBadge';
import { StatCard } from '../components/StatCard';
import { simulateMatch } from '../engine/matchSimulation';
import type { CareerSave, Club, DashboardTab, LeagueRow, MatchResult } from '../types';

interface DashboardPageProps {
  club: Club;
  manager?: string;
  save: CareerSave | null;
  table: LeagueRow[];
  clubs: Club[];
  onHome: () => void;
  onToast: (message: string) => void;
  onMatchPlayed: (result: MatchResult) => void;
}

export function DashboardPage({ club, manager, save, table, clubs, onHome, onToast, onMatchPlayed }: DashboardPageProps): JSX.Element {
  const [tab, setTab] = useState<DashboardTab>('Overview');
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const nav: Array<[DashboardTab, LucideIcon]> = [['Overview', LayoutDashboard], ['Squad', Users], ['Fixtures', CalendarDays], ['Finances', CircleDollarSign]];
  const opponent = clubs[1];
  const runMatch = (): void => {
    const result = simulateMatch(club, opponent);
    setMatchResult(result);
    onMatchPlayed(result);
  };

  return <main className="dashboard"><aside><div className="brand side-brand"><span className="brand-mark">F</span><span>FUT <em>SIMULATOR</em></span></div><div className="club-identity"><ClubBadge club={club} /><strong>{club.name}</strong><span>Manager: {manager}</span></div><nav>{nav.map(([label, Icon]) => <button key={label} className={tab === label ? 'active' : ''} onClick={() => setTab(label)}><Icon size={17} />{label}</button>)}</nav><div className="aside-footer"><button onClick={onHome}><X size={15} />Exit to start</button><small>Autosaved just now</small></div></aside><section className="dash-content"><header className="dash-header"><div><p className="eyebrow">{save?.season || '2025/26'} season · Matchday 13</p><h1>{tab}</h1></div><div className="date-pill"><CalendarDays size={15} /> Saturday, 12 October</div></header>{tab === 'Overview' && <><div className="stat-cards"><StatCard label="League position" value="1st" detail="+2 places this month" accent="green" /><StatCard label="Club level" value={club.level} detail="+3 since last season" accent="red" /><StatCard label="Transfer budget" value={`£${club.budget}m`} detail="Next window: 14 days" accent="gold" /><StatCard label="Next fixture" value="vs LA" detail="Home · in 3 days" accent="blue" /></div><div className="dash-grid"><div className="dash-card table-card"><div className="card-head"><div><p className="eyebrow">Division 1 · 2025/26</p><h2>League table</h2></div><button onClick={() => onToast('Full league table is coming next.')}>View all <ArrowRight size={15} /></button></div><table><thead><tr><th>#</th><th>CLUB</th><th>PL</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PTS</th></tr></thead><tbody>{table.map((row) => <tr key={row.club} className={row.club === club.name ? 'highlight' : ''}><td>{row.pos}</td><td><span className="table-club"><ClubBadge club={clubs.find((item) => item.name === row.club)} small />{row.club}</span></td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.gd > 0 ? `+${row.gd}` : row.gd}</td><td><b>{row.points}</b></td></tr>)}</tbody></table></div><div className="dash-card next-card"><div className="card-head"><div><p className="eyebrow">Next match</p><h2>Matchday 13</h2></div><span className="competition">LEAGUE</span></div><div className="match-date">Saturday · 12 October · 15:00</div><div className="fixture"><div><ClubBadge club={club} /><strong>{club.short}</strong><small>Home</small></div><span className="versus">{matchResult ? `${matchResult.homeGoals} — ${matchResult.awayGoals}` : 'VS'}</span><div><ClubBadge club={opponent} /><strong>{opponent.short}</strong><small>Away</small></div></div>{matchResult && <div className="match-summary"><span>{matchResult.homeShots} shots · {matchResult.possession[0]}% possession</span><span>{matchResult.awayShots} shots · {matchResult.possession[1]}% possession</span></div>}<button className="primary" onClick={runMatch}>{matchResult ? 'Simulate again' : 'Simulate match'} <ArrowRight size={16} /></button></div></div></>}{tab !== 'Overview' && <div className="coming"><Shield size={30} /><h2>{tab} is ready to be built</h2><p>The career foundation is in place. This module will connect to the same saved world.</p></div>}</section></main>;
}
