import { Award, BriefcaseBusiness, ShieldCheck } from 'lucide-react';
import type { Coach } from '../types';
import '../coaching.css';

interface CoachPanelProps { coach: Coach }

export function CoachPanel({ coach }: CoachPanelProps): JSX.Element {
  return <div className="coaching-stack"><div className="coach-hero"><div className="coach-avatar">{coach.name.split(' ').map((part) => part[0]).join('')}</div><div><p className="eyebrow">Head coach · First team</p><h2>{coach.name}</h2><p>{coach.style}</p></div><div className="coach-rating"><small>RATING</small><strong>{coach.rating}</strong></div></div><div className="coach-grid"><div className="coach-card"><BriefcaseBusiness size={18} /><span>Contract</span><strong>{coach.contractYears} years</strong><small>£{coach.salary}m annual salary</small></div><div className="coach-card"><Award size={18} /><span>Coaching rating</span><strong>{coach.rating}/100</strong><small>Squad development impact</small></div><div className="coach-card"><ShieldCheck size={18} /><span>Job security</span><strong>{coach.jobSecurity}%</strong><small>Based on current performance</small></div></div><div className="dash-card coach-note"><p className="eyebrow">COACHING PROFILE</p><h2>Managerial identity</h2><p>{coach.name} prefers {coach.style.toLowerCase()} and is currently focused on improving squad consistency across the league campaign.</p></div></div>;
}
