import { describe, expect, it } from 'vitest';
import { FORMATION_REQUIREMENTS, POSITION_GROUPS_ORDER, autoPickStartingXI, canAddPlayerToStartingXI, getPlayerGroup, rebuildStartingXI, resolveEffectiveXI } from './formations';
import { createTestPlayer } from '../testing/factories';
import { clubs } from '../data/clubs';
import { seedPlayers } from '../data/players';
import type { Formation } from '../types';
import type { PositionGroup } from './formations';


describe('formation requirements', () => {
  it('sums every formation to eleven players', () => {
    (Object.keys(FORMATION_REQUIREMENTS) as Formation[]).forEach((formation) => {
      const total = POSITION_GROUPS_ORDER.reduce((sum, group) => sum + FORMATION_REQUIREMENTS[formation][group], 0);
      expect(total).toBe(11);
    });
  });
});

describe('canAddPlayerToStartingXI', () => {
  it('blocks adding a player when his positional line is full', () => {
    const players = [
      createTestPlayer('gk', 'home', 'GK', 80),
      createTestPlayer('cb-1', 'home', 'CB', 80),
      createTestPlayer('cb-2', 'home', 'CB', 79),
      createTestPlayer('lb', 'home', 'LB', 78),
      createTestPlayer('rb', 'home', 'RB', 77),
      createTestPlayer('cb-3', 'home', 'CB', 76)
    ];
    const startingXI = ['gk', 'cb-1', 'cb-2', 'lb', 'rb'];
    expect(canAddPlayerToStartingXI(players, '4-3-3', startingXI, players[5])).toBe(false);
  });

  it('allows adding while the positional line has space', () => {
    const players = [createTestPlayer('gk', 'home', 'GK', 80), createTestPlayer('cb-1', 'home', 'CB', 80)];
    expect(canAddPlayerToStartingXI(players, '4-3-3', ['gk'], players[1])).toBe(true);
  });
});

describe('rebuildStartingXI', () => {
  it('keeps compatible players, trims overflow, and fills gaps by rating', () => {
    const players = [
      createTestPlayer('gk', 'home', 'GK', 80),
      createTestPlayer('cb-a', 'home', 'CB', 80),
      createTestPlayer('cb-b', 'home', 'CB', 78),
      createTestPlayer('lb', 'home', 'LB', 77),
      createTestPlayer('rb', 'home', 'RB', 76),
      createTestPlayer('cb-c', 'home', 'CB', 74),
      createTestPlayer('dm-a', 'home', 'DM', 75),
      createTestPlayer('md-a', 'home', 'MD', 74),
      createTestPlayer('dm-b', 'home', 'DM', 73),
      createTestPlayer('md-b', 'home', 'MD', 72),
      createTestPlayer('wg-a', 'home', 'WG', 73),
      createTestPlayer('fw', 'home', 'FW', 72),
      createTestPlayer('wg-b', 'home', 'WG', 71)
    ];
    const previousXI = ['gk', 'cb-a', 'cb-b', 'lb', 'rb', 'cb-c', 'dm-a', 'md-a'];
    const rebuilt = rebuildStartingXI(players, 'home', '4-3-3', previousXI);
    const counts = { GK: 0, DEF: 0, MID: 0, ATT: 0 } as Record<PositionGroup, number>;
    players.filter((player) => rebuilt.includes(player.id)).forEach((player) => { counts[getPlayerGroup(player)] += 1; });
    expect(rebuilt).toHaveLength(11);
    expect(counts).toEqual({ GK: 1, DEF: 4, MID: 3, ATT: 3 });
    previousXI.filter((id) => id !== 'cb-c').forEach((id) => expect(rebuilt).toContain(id));
    expect(rebuilt).not.toContain('cb-c');
    expect(rebuilt).toContain('dm-b');
    expect(rebuilt).toContain('wg-a');
    expect(rebuilt).toContain('fw');
    expect(rebuilt).toContain('wg-b');
  });

  it('fills each positional line with the best available players', () => {
    const players = [
      createTestPlayer('gk', 'home', 'GK', 70),
      createTestPlayer('gk-weak', 'home', 'GK', 40),
      createTestPlayer('cb-1', 'home', 'CB', 80),
      createTestPlayer('cb-2', 'home', 'CB', 78),
      createTestPlayer('cb-3', 'home', 'CB', 76, { injured: true }),
      createTestPlayer('dm', 'home', 'DM', 75),
      createTestPlayer('md', 'home', 'MD', 74),
      createTestPlayer('wg', 'home', 'WG', 73),
      createTestPlayer('fw', 'home', 'FW', 72)
    ];
    const picked = autoPickStartingXI(players, 'home', '4-4-2');
    expect(picked).toContain('gk');
    expect(picked).not.toContain('gk-weak');
    expect(picked).not.toContain('cb-3');
    expect(picked).toHaveLength(7);
  });

  it('creates a formation-valid starting XI for each seeded club', () => {
    const formation: Formation = '4-3-3';
    const picked = autoPickStartingXI(seedPlayers, clubs[0].id, formation);
    const counts = { GK: 0, DEF: 0, MID: 0, ATT: 0 } as Record<PositionGroup, number>;
    seedPlayers.filter((player) => picked.includes(player.id)).forEach((player) => { counts[getPlayerGroup(player)] += 1; });
    expect(picked).toHaveLength(11);
    expect(counts).toEqual(FORMATION_REQUIREMENTS[formation]);
  });
});

describe('resolveEffectiveXI', () => {
  const fullSquad = [
    createTestPlayer('gk', 'home', 'GK', 80),
    createTestPlayer('cb-a', 'home', 'CB', 80),
    createTestPlayer('cb-b', 'home', 'CB', 78),
    createTestPlayer('lb', 'home', 'LB', 77),
    createTestPlayer('rb', 'home', 'RB', 76),
    createTestPlayer('cb-bench', 'home', 'CB', 74),
    createTestPlayer('dm-a', 'home', 'DM', 75),
    createTestPlayer('dm-b', 'home', 'DM', 73),
    createTestPlayer('md-a', 'home', 'MD', 74),
    createTestPlayer('md-b', 'home', 'MD', 72),
    createTestPlayer('wg-a', 'home', 'WG', 73),
    createTestPlayer('fw', 'home', 'FW', 72),
    createTestPlayer('wg-b', 'home', 'WG', 71)
  ];

  it('replaces unavailable starters with the best available bench player in the same line', () => {
    const injuredSquad = fullSquad.map((player) => player.id === 'cb-a' ? { ...player, injured: true } : player);
    const selected = ['gk', 'cb-a', 'cb-b', 'lb', 'rb', 'dm-a', 'dm-b', 'md-a', 'wg-a', 'fw', 'wg-b'];
    const effective = resolveEffectiveXI(injuredSquad, 'home', '4-3-3', selected);
    expect(effective).not.toContain('cb-a');
    expect(effective).toContain('cb-bench');
    expect(effective).toHaveLength(11);
    selected.filter((id) => id !== 'cb-a').forEach((id) => expect(effective).toContain(id));
  });

  it('caps legacy XIs that overfill a positional line', () => {
    const selected = ['gk', 'cb-a', 'cb-b', 'cb-bench', 'lb', 'rb', 'dm-a', 'dm-b', 'md-a', 'wg-a', 'fw'];
    const effective = resolveEffectiveXI(fullSquad, 'home', '4-3-3', selected);
    expect(effective).not.toContain('cb-bench');
    expect(effective).toContain('wg-b');
    expect(effective).toHaveLength(11);
  });

  it('auto-picks a formation-valid XI for AI clubs', () => {
    const effective = resolveEffectiveXI(fullSquad, 'home', '4-4-2');
    const counts = { GK: 0, DEF: 0, MID: 0, ATT: 0 } as Record<PositionGroup, number>;
    fullSquad.filter((player) => effective.includes(player.id)).forEach((player) => { counts[getPlayerGroup(player)] += 1; });
    expect(effective).toHaveLength(11);
    expect(counts).toEqual(FORMATION_REQUIREMENTS['4-4-2']);
  });
});
