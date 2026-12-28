import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, CalendarDays, ChevronDown, CircleDollarSign, Flag, LayoutDashboard, Plus, Save, Shield, Trophy, Users, X } from 'lucide-react';
import './styles.css';

const clubs = [
  { id: 'northbridge', name: 'Northbridge FC', country: 'England', division: 1, level: 78, color: '#cf3f51', stadium: 'Crown Park', capacity: 48200, budget: 61.4, short: 'NFC' },
  { id: 'lakeside', name: 'Lakeside Athletic', country: 'England', division: 1, level: 72, stadium: 'The Lakehouse', capacity: 31400, budget: 38.2, color: '#1d9a83', short: 'LA' },
  { id: 'redmont', name: 'Redmont United', country: 'England', division: 1, level: 68, stadium: 'Montrose Stadium', capacity: 27500, budget: 29.8, color: '#e07b39', short: 'RU' },
  { id: 'oakvale', name: 'Oakvale Rovers', country: 'England', division: 2, level: 63, stadium: 'Oakvale Ground', capacity: 19800, budget: 17.6, color: '#4c78c2', short: 'OR' },
  { id: 'harbor', name: 'Harbor Town', country: 'England', division: 2, level: 58, stadium: 'Tideway Park', capacity: 15400, budget: 12.1, color: '#7357b8', short: 'HT' },
  { id: 'verdant', name: 'Verdant City', country: 'England', division: 2, level: 55, stadium: 'The Gardens', capacity: 12100, budget: 9.7, color: '#5e9d53', short: 'VC' }
];

const seedTable = [
  ['Northbridge FC', 12, 9, 2, 1, 29, 27], ['Lakeside Athletic', 12, 8, 2, 2, 26, 19], ['Redmont United', 12, 6, 3, 3, 21, 12], ['Oakvale Rovers', 12, 5, 2, 5, 17, -1], ['Harbor Town', 12, 3, 2, 7, 11, -9], ['Verdant City', 12, 1, 1, 10, 4, -18]
].map((row, i) => ({ pos: i + 1, club: row[0], played: row[1], won: row[2], drawn: row[3], lost: row[4], points: row[5], gd: row[6] }));

const saveKey = 'fut-simulator-saves';
const loadSaves = () => { try { return JSON.parse(localStorage.getItem(saveKey) || '[]'); } catch { return []; } };

function ClubBadge({ club, small = false }) { return <span className={small ? 'club-badge small' : 'club-badge'} style={{ background: club?.color || '#cf3f51' }}>{club?.short || 'FC'}</span>; }

function App() {
  const [screen, setScreen] = useState('home');
  const [saves, setSaves] = useState(loadSaves);
  const [manager, setManager] = useState('');
  const [selected, setSelected] = useState(clubs[0].id);
  const [saveName, setSaveName] = useState('');
  const [activeSave, setActiveSave] = useState(null);
  const [toast, setToast] = useState('');
  const club = clubs.find(c => c.id === selected) || clubs[0];
  const clubTable = useMemo(() => seedTable.map(row => row.club === club.name ? { ...row, club: club.name } : row), [club.name]);

  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const createSave = () => {
    if (!manager.trim() || !saveName.trim()) return notify('Add your manager name and a save name first.');
    const item = { id: crypto.randomUUID(), name: saveName.trim(), manager: manager.trim(), clubId: club.id, createdAt: new Date().toISOString(), season: '2025/26' };
    const next = [item, ...saves]; setSaves(next); localStorage.setItem(saveKey, JSON.stringify(next)); setActiveSave(item); setScreen('dashboard');
  };
  const openSave = (item) => { setActiveSave(item); setSelected(item.clubId); setScreen('dashboard'); };

  if (screen === 'dashboard') return <Dashboard club={club} manager={activeSave?.manager} save={activeSave} table={clubTable} onHome={() => setScreen('home')} onToast={notify} />;
  return <main className="app-shell"><div className="grain" />
    <header className="topbar"><div className="brand"><span className="brand-mark">F</span><span>FUT <em>SIMULATOR</em></span></div><div className="topbar-note">CAREER MODE <span>•</span> 2025/26</div></header>
    <section className="hero"><div className="hero-copy"><p className="eyebrow">A football management story</p><h1>Your club.<br /><span>Your decisions.</span></h1><p className="hero-text">Build a dynasty from the touchline. Every match, transfer and choice shapes your club's future.</p><div className="hero-rule" /></div><div className="stadium-art"><div className="sun" /><div className="stadium-lines" /><div className="pitch"><span /><span /><span /></div></div></section>
    <section className="landing-grid"><div className="panel new-game"><div className="panel-title"><span className="step">01</span><div><h2>Start a new career</h2><p>Choose your club and set your first season in motion.</p></div></div><div className="field-row"><label>Manager name<input value={manager} onChange={e => setManager(e.target.value)} placeholder="e.g. Alex Morgan" /></label><label>Save name<input value={saveName} onChange={e => setSaveName(e.target.value)} placeholder="e.g. The Rebuild" /></label></div><label>Choose your club<select value={selected} onChange={e => setSelected(e.target.value)}>{clubs.map(c => <option key={c.id} value={c.id}>{c.name} · Level {c.level} · Division {c.division}</option>)}</select></label><div className="club-preview"><ClubBadge club={club} /><div><strong>{club.name}</strong><span>{club.country} · Division {club.division} · {club.stadium}</span></div><div className="preview-level"><small>CLUB LEVEL</small><b>{club.level}</b></div></div><button className="primary" onClick={createSave}>Begin career <ArrowRight size={17} /></button></div>
      <div className="side-stack"><div className="panel load-game"><div className="panel-title"><span className="step">02</span><div><h2>Continue a career</h2><p>Your saved worlds, ready when you are.</p></div></div>{saves.length === 0 ? <div className="empty"><Save size={20} /><span>No careers saved yet.</span></div> : saves.slice(0, 3).map(s => { const c = clubs.find(x => x.id === s.clubId); return <button className="save-row" key={s.id} onClick={() => openSave(s)}><ClubBadge club={c} small /><span><strong>{s.name}</strong><small>{s.manager} · {c.name}</small></span><ArrowRight size={16} /></button>; })}</div><div className="panel principles"><p className="eyebrow">THE SIMULATION</p><div><Trophy size={18} /><span>Every result matters</span></div><div><Users size={18} /><span>Build your own identity</span></div><div><CalendarDays size={18} /><span>One season at a time</span></div></div></div></section>
    {toast && <div className="toast">{toast}</div>}
  </main>;
}

function Dashboard({ club, manager, save, table, onHome, onToast }) {
  const [tab, setTab] = useState('Overview');
  const nav = [['Overview', LayoutDashboard], ['Squad', Users], ['Fixtures', CalendarDays], ['Finances', CircleDollarSign]];
  return <main className="dashboard"><aside><div className="brand side-brand"><span className="brand-mark">F</span><span>FUT <em>SIMULATOR</em></span></div><div className="club-identity"><ClubBadge club={club} /><strong>{club.name}</strong><span>Manager: {manager}</span></div><nav>{nav.map(([label, Icon]) => <button key={label} className={tab === label ? 'active' : ''} onClick={() => setTab(label)}><Icon size={17} />{label}</button>)}</nav><div className="aside-footer"><button onClick={onHome}><X size={15} />Exit to start</button><small>Autosaved just now</small></div></aside><section className="dash-content"><header className="dash-header"><div><p className="eyebrow">{save?.season || '2025/26'} season · Matchday 13</p><h1>{tab}</h1></div><div className="date-pill"><CalendarDays size={15} /> Saturday, 12 October</div></header>{tab === 'Overview' && <><div className="stat-cards"><Stat label="League position" value="1st" detail="+2 places this month" accent="green" /><Stat label="Club level" value={club.level} detail="+3 since last season" accent="red" /><Stat label="Transfer budget" value={`£${club.budget}m`} detail="Next window: 14 days" accent="gold" /><Stat label="Next fixture" value="vs LA" detail="Home · in 3 days" accent="blue" /></div><div className="dash-grid"><div className="dash-card table-card"><div className="card-head"><div><p className="eyebrow">Division 1 · 2025/26</p><h2>League table</h2></div><button onClick={() => onToast('Full league table is coming next.')}>View all <ArrowRight size={15} /></button></div><table><thead><tr><th>#</th><th>CLUB</th><th>PL</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PTS</th></tr></thead><tbody>{table.map(row => <tr key={row.club} className={row.club === club.name ? 'highlight' : ''}><td>{row.pos}</td><td><span className="table-club"><ClubBadge club={clubs.find(c => c.name === row.club)} small />{row.club}</span></td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td>{row.gd > 0 ? `+${row.gd}` : row.gd}</td><td><b>{row.points}</b></td></tr>)}</tbody></table></div><div className="dash-card next-card"><div className="card-head"><div><p className="eyebrow">Next match</p><h2>Matchday 13</h2></div><span className="competition">LEAGUE</span></div><div className="match-date">Saturday · 12 October · 15:00</div><div className="fixture"><div><ClubBadge club={club} /><strong>{club.short}</strong><small>Home</small></div><span className="versus">VS</span><div><ClubBadge club={clubs[1]} /><strong>{clubs[1].short}</strong><small>Away</small></div></div><button className="primary" onClick={() => onToast('Match simulation will be available in the next update.')}>Prepare for match <ArrowRight size={16} /></button></div></div></>}{tab !== 'Overview' && <div className="coming"><Shield size={30} /><h2>{tab} is ready to be built</h2><p>The career foundation is in place. This module will connect to the same saved world.</p></div>}</section></main>;
}
function Stat({ label, value, detail, accent }) { return <div className={`stat-card ${accent}`}><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>; }

createRoot(document.getElementById('root')).render(<App />);
