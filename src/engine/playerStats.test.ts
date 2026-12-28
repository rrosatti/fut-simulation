import { describe, expect, it } from 'vitest';
import { applyMatchPlayerStats } from './playerStats';
import type { Club, MatchResult, Player, PlayerPosition } from '../types';

const clubs: Club[] = [
  { id: 'home', name: 'Home FC', country: 'England', division: 1, level: 70, color: '#fff', stadium: 'Home Park', capacity: 1000, budget: 10, short: 'HOM' },
  { id: 'away', name: 'Away FC', country: 'England', division: 1, level: 70, color: '#fff', stadium: 'Away Park', capacity: 1000, budget: 10, short: 'AWY' },
];

const player = (id: string, clubId: string, position: PlayerPosition, level: number, overrides: Partial<Player> = {}): Player => ({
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
  ...overrides,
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
    expect(updated.find((candidate) => candidate.id === 'home-fw')?.assists).toBe(0);
    expect(updated.find((candidate) => candidate.id === 'home-wg')?.assists).toBe(2);
    expect(updated.find((candidate) => candidate.id === 'away-fw')?.goals).toBe(1);
  });

  it('credits appearances and minutes to the managed starting XI only', () => {
    const players = [player('xi-fw', 'home', 'FW', 90), player('bench-fw', 'home', 'FW', 85)];
    const updated = applyMatchPlayerStats(players, [result(1, 0)], clubs, { managedClubId: 'home', startingXI: ['xi-fw'] });
    expect(updated.find((candidate) => candidate.id === 'xi-fw')).toMatchObject({ appearances: 1, minutesPlayed: 90, goals: 1 });
    expect(updated.find((candidate) => candidate.id === 'bench-fw')).toMatchObject({ appearances: 0, minutesPlayed: 0, goals: 0 });
  });

  it('auto-picks the best eleven available players for AI clubs', () => {
    const roster = Array.from({ length: 13 }, (_, index): Player => player(`home-${50 + index}`, 'home', 'MD', 50 + index));
    const updated = applyMatchPlayerStats(roster, [result(1, 0)], clubs);
    expect(updated.find((candidate) => candidate.id === 'home-62')?.appearances).toBe(1);
    expect(updated.find((candidate) => candidate.id === 'home-52')?.appearances).toBe(1);
    expect(updated.find((candidate) => candidate.id === 'home-51')?.appearances).toBe(0);
    expect(updated.find((candidate) => candidate.id === 'home-50')?.appearances).toBe(0);
  });

  it('skips injured and suspended XI members', () => {
    const players = [
      player('fit', 'home', 'MD', 80),
      player('injured', 'home', 'MD', 80, { injured: true }),
      player('suspended', 'home', 'MD', 80, { suspensionWeeks: 2 }),
    ];
    const updated = applyMatchPlayerStats(players, [result(0, 0)], clubs, { managedClubId: 'home', startingXI: ['fit', 'injured', 'suspended'] });
    expect(updated.find((candidate) => candidate.id === 'fit')?.appearances).toBe(1);
    expect(updated.find((candidate) => candidate.id === 'injured')?.appearances).toBe(0);
    expect(updated.find((candidate) => candidate.id === 'suspended')?.appearances).toBe(0);
  });

  it('gives goalkeeper stats to the highest-rated participating keeper only', () => {
    const players = [player('gk-70', 'home', 'GK', 70), player('gk-85', 'home', 'GK', 85)];
    const updated = applyMatchPlayerStats(players, [result(0, 2)], clubs, { managedClubId: 'home', startingXI: ['gk-70', 'gk-85'] });
    expect(updated.find((candidate) => candidate.id === 'gk-70')).toMatchObject({ appearances: 1, goalsConceded: 0, cleanSheets: 0 });
    expect(updated.find((candidate) => candidate.id === 'gk-85')).toMatchObject({ appearances: 1, goalsConceded: 2, cleanSheets: 0 });
  });

  it('does not credit bench players with goals', () => {
    const players = [player('xi-fw', 'home', 'FW', 70), player('bench-fw', 'home', 'FW', 99)];
    const updated = applyMatchPlayerStats(players, [result(2, 0)], clubs, { managedClubId: 'home', startingXI: ['xi-fw'] });
    expect(updated.find((candidate) => candidate.id === 'xi-fw')?.goals).toBe(2);
    expect(updated.find((candidate) => candidate.id === 'bench-fw')?.goals).toBe(0);
  });
});
