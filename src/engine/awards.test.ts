import { describe, expect, it } from 'vitest';
import { computeSeasonAwards } from './awards';
import { createTestPlayer } from '../testing/factories';

describe('computeSeasonAwards', () => {
  it('picks the golden boot by goals with assists as the tie-break', () => {
    const players = [
      createTestPlayer('a', 'home', 'FW', 80, { goals: 10, assists: 2 }),
      createTestPlayer('b', 'home', 'FW', 90, { goals: 10, assists: 5 }),
      createTestPlayer('c', 'away', 'FW', 95, { goals: 9, assists: 20 })
    ];
    const awards = computeSeasonAwards(players, '2025/26');
    expect(awards.season).toBe('2025/26');
    expect(awards.goldenBootPlayerId).toBe('b');
  });

  it('picks the golden glove by clean sheets with goals conceded as the tie-break', () => {
    const players = [
      createTestPlayer('gk-a', 'home', 'GK', 80, { cleanSheets: 8, goalsConceded: 12 }),
      createTestPlayer('gk-b', 'away', 'GK', 80, { cleanSheets: 8, goalsConceded: 5 }),
      createTestPlayer('gk-c', 'away', 'GK', 80, { cleanSheets: 5, goalsConceded: 0 })
    ];
    expect(computeSeasonAwards(players, '2025/26').goldenGlovePlayerId).toBe('gk-b');
  });

  it('picks the player of the season by the weighted ranking', () => {
    const players = [
      createTestPlayer('fw', 'home', 'FW', 80, { goals: 10 }),
      createTestPlayer('wg', 'home', 'WG', 90, { goals: 2, assists: 20 })
    ];
    expect(computeSeasonAwards(players, '2025/26').playerOfTheSeasonPlayerId).toBe('wg');
  });
});
