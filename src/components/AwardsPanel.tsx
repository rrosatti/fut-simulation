import { Crown, Medal, Trophy } from 'lucide-react';
import type { Club, Player } from '../types';
import '../awards.css';

interface AwardsPanelProps { players: Player[]; clubs: Club[] }

export function AwardsPanel({ players, clubs }: AwardsPanelProps): JSX.Element {
  const ranking = [...players].map((player) => ({ player, score: player.goals * 4 + player.assists * 2 + player.level })).sort((first, second) => second.score - first.score).slice(0, 6);
  const boot = [...players].sort((first, second) => second.goals - first.goals || second.assists - first.assists)[0];
  const clubName = (id: string): string => clubs.find((club) => club.id === id)?.name || 'Unknown club';
  const goalkeeper = [...players].filter((player) => player.position === 'GK').sort((first, second) => second.cleanSheets - first.cleanSheets || first.goalsConceded - second.goalsConceded)[0];
  return <div className="awards-stack"><div className="awards-hero"><div><p className="eyebrow">Season awards · {new Date().getFullYear()}</p><h2>Recognise the best</h2><p>Individual performance, club success, and consistency shape the end-of-season awards.</p></div><Trophy size={36} /></div><div className="awards-grid"><div className="dash-card award-card golden-boot"><Crown size={22} /><p className="eyebrow">GOLDEN BOOT</p>{boot && <><h2>{boot.name}</h2><span>{clubName(boot.clubId)}</span><strong>{boot.goals} goals</strong></>}</div><div className="dash-card award-card goalkeeper-award"><Crown size={22} /><p className="eyebrow">GOLDEN GLOVE</p>{goalkeeper && <><h2>{goalkeeper.name}</h2><span>{clubName(goalkeeper.clubId)}</span><strong>{goalkeeper.cleanSheets || 0} clean sheets · {goalkeeper.goalsConceded || 0} conceded</strong></>}</div><div className="dash-card ranking-card"><div className="card-head"><div><p className="eyebrow">Player of the season</p><h2>Ballon d'Or ranking</h2></div><Medal size={20} /></div>{ranking.map(({ player }, index) => <div className="award-row" key={player.id}><b>{index + 1}</b><span><strong>{player.name}</strong><small>{player.position} · {clubName(player.clubId)}</small></span><em>{player.goals}G · {player.assists}A</em></div>)}</div></div></div>;
}
