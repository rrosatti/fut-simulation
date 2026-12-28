import { simulateMatch } from './matchSimulation';
import type { Club, CupMatch } from '../types';

const rounds: CupMatch['round'][] = ['Quarter-final', 'Semi-final', 'Final'];

export function simulateCupRound(matches: CupMatch[], clubs: Club[]): CupMatch[] {
  const round = rounds.find((candidate) => matches.some((match) => match.round === candidate && match.status === 'scheduled' && match.homeClubId && match.awayClubId));
  if (!round) return matches;
  const next = matches.map((match) => ({ ...match }));
  next.filter((match) => match.round === round && match.status === 'scheduled' && match.homeClubId && match.awayClubId).forEach((match) => {
    const home = clubs.find((club) => club.id === match.homeClubId)!;
    const away = clubs.find((club) => club.id === match.awayClubId)!;
    const result = simulateMatch(home, away);
    match.homeGoals = result.homeGoals;
    match.awayGoals = result.awayGoals;
    match.winnerClubId = result.homeGoals >= result.awayGoals ? home.id : away.id;
    match.status = 'played';
  });
  const winner = (id: string): string | undefined => next.find((match) => match.id === id)?.winnerClubId;
  if (round === 'Quarter-final') {
    const semi1 = next.find((match) => match.id === 'cup-sf-1');
    const semi2 = next.find((match) => match.id === 'cup-sf-2');
    if (semi1) { semi1.awayClubId = winner('cup-qf-2'); delete semi1.awayLabel; }
    if (semi2) { semi2.awayClubId = winner('cup-qf-1'); delete semi2.awayLabel; }
  }
  if (round === 'Semi-final') {
    const final = next.find((match) => match.id === 'cup-final');
    if (final) { final.homeClubId = winner('cup-sf-1'); final.awayClubId = winner('cup-sf-2'); delete final.homeLabel; delete final.awayLabel; }
  }
  return next;
}
