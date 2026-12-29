import { describe, expect, it } from 'vitest';
import { MAX_SUBSTITUTIONS, selectAutomaticSubstitution } from './substitutions';
import { createTestPlayer } from '../testing/factories';
import type { MatchSubstitution } from '../types';

describe('selectAutomaticSubstitution', () => {
  it('replaces a fatigued starter with the best same-group bench player', () => {
    const players = [
      createTestPlayer('tired-forward', 'ai', 'FW', 80),
      createTestPlayer('fresh-forward', 'ai', 'FW', 78),
      createTestPlayer('bench-midfielder', 'ai', 'MD', 95)
    ];

    const substitution = selectAutomaticSubstitution(players, 'ai', ['tired-forward', 'bench-midfielder'], 75);

    expect(substitution).toEqual({
      clubId: 'ai',
      outgoingPlayerId: 'tired-forward',
      incomingPlayerId: 'fresh-forward',
      minute: 75
    });
  });

  it('does not substitute across positional groups', () => {
    const players = [
      createTestPlayer('tired-forward', 'ai', 'FW', 80),
      createTestPlayer('bench-midfielder', 'ai', 'MD', 95)
    ];

    expect(selectAutomaticSubstitution(players, 'ai', ['tired-forward'], 75)).toBeNull();
  });

  it('keeps the starter when no bench player projects better', () => {
    const players = [
      createTestPlayer('strong-forward', 'ai', 'FW', 90),
      createTestPlayer('weak-forward', 'ai', 'FW', 70)
    ];

    expect(selectAutomaticSubstitution(players, 'ai', ['strong-forward'], 45)).toBeNull();
  });

  it('respects the club substitution limit', () => {
    const players = [
      createTestPlayer('forward-one', 'ai', 'FW', 80),
      createTestPlayer('forward-two', 'ai', 'FW', 90),
      createTestPlayer('midfielder-one', 'ai', 'MD', 80),
      createTestPlayer('midfielder-two', 'ai', 'MD', 90)
    ];
    const substitutions: MatchSubstitution[] = Array.from({ length: MAX_SUBSTITUTIONS }, (_, index) => ({
      clubId: 'ai',
      outgoingPlayerId: `player-${index}`,
      incomingPlayerId: `replacement-${index}`,
      minute: 45
    }));

    expect(selectAutomaticSubstitution(players, 'ai', ['forward-one', 'midfielder-one'], 75, substitutions)).toBeNull();
  });

  it('does not replace a player who was already brought on', () => {
    const players = [
      createTestPlayer('remaining-starter', 'ai', 'FW', 100),
      createTestPlayer('first-substitute', 'ai', 'FW', 70),
      createTestPlayer('second-substitute', 'ai', 'FW', 80)
    ];
    const substitutions: MatchSubstitution[] = [{
      clubId: 'ai',
      outgoingPlayerId: 'original-starter',
      incomingPlayerId: 'first-substitute',
      minute: 45
    }];

    expect(selectAutomaticSubstitution(players, 'ai', ['remaining-starter', 'first-substitute'], 75, substitutions)).toBeNull();
  });
});
