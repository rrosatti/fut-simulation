import { describe, expect, it } from 'vitest';
import { seedLeagueTable } from './league';
import { seedPlayers } from './players';

describe('fresh career seed data', () => {
  it('starts every club on zero points with no matches played', () => {
    expect(seedLeagueTable).toHaveLength(6);
    expect(seedLeagueTable.every((row) => row.played === 0 && row.won === 0 && row.drawn === 0 && row.lost === 0 && row.points === 0 && row.gd === 0)).toBe(true);
  });

  it('starts every player on zero season stats', () => {
    expect(seedPlayers.every((player) => player.goals === 0 && player.assists === 0 && player.appearances === 0 && player.minutesPlayed === 0 && player.cleanSheets === 0 && player.goalsConceded === 0)).toBe(true);
  });
});
