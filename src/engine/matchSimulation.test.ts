import { describe, expect, it } from 'vitest';
import { mergeMatchSegments, simulateMatch, simulateMatchSegment } from './matchSimulation';
import type { Club, MatchSegment, Player } from '../types';

const home: Club = { id: 'home', name: 'Home FC', country: 'England', division: 1, level: 70, color: '#fff', stadium: 'Home Park', capacity: 1000, budget: 10, short: 'HOM' };
const away: Club = { id: 'away', name: 'Away FC', country: 'England', division: 1, level: 68, color: '#fff', stadium: 'Away Park', capacity: 1000, budget: 10, short: 'AWY' };
const players: Player[] = [];

describe('simulateMatchSegment', () => {
  it('creates a segment with scaled match data', () => {
    const segment = simulateMatchSegment(home, away, players, 60, 75);
    expect(segment).toMatchObject({ homeClub: 'Home FC', awayClub: 'Away FC', startMinute: 60, endMinute: 75 });
    expect(segment.homeGoals).toBeGreaterThanOrEqual(0);
    expect(segment.awayGoals).toBeGreaterThanOrEqual(0);
    expect(segment.homeShots).toBeGreaterThanOrEqual(1);
    expect(segment.awayShots).toBeGreaterThanOrEqual(1);
    expect(segment.homePossession).toBeGreaterThanOrEqual(30);
    expect(segment.homePossession).toBeLessThanOrEqual(70);
  });
});

describe('mergeMatchSegments', () => {
  it('combines segment totals and weights possession by minutes played', () => {
    const segments: MatchSegment[] = [
      { homeClub: 'Home FC', awayClub: 'Away FC', startMinute: 0, endMinute: 60, homeGoals: 1, awayGoals: 0, homeShots: 6, awayShots: 4, homePossession: 60, homeYellowCards: 1, awayYellowCards: 0, homeRedCards: 0, awayRedCards: 0 },
      { homeClub: 'Home FC', awayClub: 'Away FC', startMinute: 60, endMinute: 90, homeGoals: 0, awayGoals: 2, homeShots: 2, awayShots: 5, homePossession: 40, homeYellowCards: 0, awayYellowCards: 1, homeRedCards: 0, awayRedCards: 0 }
    ];
    const result = mergeMatchSegments(home, away, segments);
    expect(result).toMatchObject({ homeGoals: 1, awayGoals: 2, homeShots: 8, awayShots: 9, homeYellowCards: 1, awayYellowCards: 1 });
    expect(result.possession).toEqual([53, 47]);
    expect(result.segments).toEqual(segments);
  });
});

describe('simulateMatch', () => {
  it('returns a ninety-minute segment with the final result', () => {
    const result = simulateMatch(home, away, players);
    expect(result.homeClub).toBe('Home FC');
    expect(result.awayClub).toBe('Away FC');
    expect(result.segments).toHaveLength(1);
    expect(result.segments?.[0]).toMatchObject({ startMinute: 0, endMinute: 90 });
  });
});
