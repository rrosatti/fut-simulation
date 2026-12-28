import { describe, expect, it } from 'vitest';
import { applyMatchPlayerStats } from './playerStats';
import type { Club, MatchResult, Player, PlayerPosition } from '../types';

const clubs: Club[] = [
  { id: 'home', name: 'Home FC', country: 'England', division: 1, level: 70, color: '#fff', stadium: 'Home Park', capacity: 1000, budget: 10, short: 'HOM' },
  { id: 'away', name: 'Away FC', country: 'England', division: 1, level: 70, color: '#fff', stadium: 'Away Park', capacity: 1000, budget: 10, short: 'AWY' },
];

const player = (id: string, clubId: string, position: PlayerPosition, level: number): Player => ({
  id,
  name: id,
  clubId,
  position,
  age: 24,
  level,
  goals: 0,
  assists: 0,
  appearances: 0,
  minutesPlayed: 0,
  cleanSheets: 0,
  goalsConceded: 0,
  salary: 1,
  contractYearsRemaining: 2,
  marketValue: 10,
  injured: false,
  condition: 100,
  morale: 75,
  injuryWeeks: 0,
  yellowCards: 0,
  redCards: 0,
  suspensionWeeks: 0,
  superstar: false,
});

const result = (homeGoals: number, awayGoals: number): MatchResult => ({
  homeClub: 'Home FC',
  awayClub: 'Away FC',
  homeGoals,
  awayGoals,
  homeShots: 0,
  awayShots: 0,
  possession: [50, 50],
});

describe('applyMatchPlayerStats', () => {
  it('credits the goalkeeper with appearances, minutes, clean sheets, and goals conceded', () => {
    const players = [player('home-gk', 'home', 'GK', 80), player('away-gk', 'away', 'GK', 80)];
    const updated = applyMatchPlayerStats(players, [result(0, 2)], clubs);
    expect(updated.find((candidate) => candidate.id === 'home-gk')).toMatchObject({ appearances: 1, minutesPlayed: 90, cleanSheets: 0, goalsConceded: 2 });
    expect(updated.find((candidate) => candidate.id === 'away-gk')).toMatchObject({ appearances: 1, minutesPlayed: 90, cleanSheets: 1, goalsConceded: 0 });
  });

  it('never gives goalkeepers goals or assists', () => {
    const players = [player('home-gk', 'home', 'GK', 80), player('home-fw', 'home', 'FW', 90)];
    const updated = applyMatchPlayerStats(players, [result(3, 0)], clubs);
    const goalkeeper = updated.find((candidate) => candidate.id === 'home-gk')!;
    expect(goalkeeper.goals).toBe(0);
    expect(goalkeeper.assists).toBe(0);
  });

  it('credits outfield scorers and assisters', () => {
    const players = [
      player('home-fw', 'home', 'FW', 90),
      player('home-wg', 'home', 'WG', 85),
      player('away-fw', 'away', 'FW', 90),
    ];
    const updated = applyMatchPlayerStats(players, [result(2, 1)], clubs);
    expect(updated.find((candidate) => candidate.id === 'home-fw')?.goals).toBe(2);
    expect(updated.find((candidate) => candidate.id === 'home-wg')?.assists).toBe(2);
    expect(updated.find((candidate) => candidate.id === 'away-fw')?.goals).toBe(1);
  });
});
