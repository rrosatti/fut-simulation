import { describe, expect, it } from 'vitest';
import { createBoardObjectives, refreshBoard } from './board';
import { createCareer } from '../data/saves';
import { clubs } from '../data/clubs';
import { seedLeagueTable } from '../data/league';
import { seedPlayers } from '../data/players';
import { seedCoaches } from '../data/coaches';
import { seedScouts } from '../data/scouts';
import { createCupBracket } from './cup';
import { generateLeagueFixtures } from './fixtureGenerator';

const createTestCareer = () => createCareer({
  name: 'Test career',
  manager: 'Tester',
  clubId: clubs[0].id,
  leagueTable: seedLeagueTable,
  cupMatches: createCupBracket(clubs),
  economy: { budget: 10, stadiumCapacity: 1000, ticketPrice: 32, advertisingRevenue: 0.8 },
  scouts: seedScouts,
  coach: seedCoaches[0],
  fixtures: generateLeagueFixtures(clubs),
  players: seedPlayers
});

describe('createBoardObjectives', () => {
  it('sets a points target reachable in a 10-matchday season', () => {
    const pointsObjective = createBoardObjectives().find((objective) => objective.id === 'league-points');
    expect(pointsObjective).toMatchObject({ target: 18, description: 'Reach 18 league points.' });
  });
});

describe('refreshBoard', () => {
  it('completes the points objective once the target is reached', () => {
    const save = createTestCareer();
    const table = save.leagueTable.map((row) => row.club === clubs[0].name ? { ...row, points: 18 } : row);
    const refreshed = refreshBoard({ ...save, leagueTable: table }, clubs[0]);
    const pointsObjective = refreshed.boardObjectives.find((objective) => objective.id === 'league-points');
    expect(pointsObjective).toMatchObject({ current: 18, completed: true });
  });
});
