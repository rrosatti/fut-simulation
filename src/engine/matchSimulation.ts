import type { Club, MatchResult, Player } from '../types';

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function goalsFor(expectedGoals: number): number {
  const attempts = Math.max(1, Math.round(expectedGoals * 3));
  let goals = 0;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (Math.random() < expectedGoals / attempts) goals += 1;
  }
  return Math.min(goals, 6);
}

export function getTeamStrength(club: Club, players: Player[] = []): number {
  const roster = players.filter((player) => player.clubId === club.id && !player.injured && player.suspensionWeeks === 0);
  if (roster.length === 0) return club.level;
  const averageLevel = roster.reduce((total, player) => total + player.level * (player.condition / 100), 0) / roster.length;
  return club.level * 0.4 + averageLevel * 0.6;
}

export function simulateMatch(home: Club, away: Club, players: Player[] = []): MatchResult {
  const homeStrength = getTeamStrength(home, players) + 4;
  const awayStrength = getTeamStrength(away, players);
  const homeShare = homeStrength / (homeStrength + awayStrength);
  const homeGoals = goalsFor(clamp(0.55 + homeShare * 1.55, 0.65, 2.45));
  const awayGoals = goalsFor(clamp(0.35 + (1 - homeShare) * 1.35, 0.45, 2.05));
  const homePossession = clamp(Math.round(45 + (home.level - away.level) * 0.22 + 4), 35, 65);
  const homeYellowCards = Math.floor(Math.random() * 3);
  const awayYellowCards = Math.floor(Math.random() * 3);
  const homeRedCards = Math.random() < 0.04 ? 1 : 0;
  const awayRedCards = Math.random() < 0.04 ? 1 : 0;

  return {
    homeClub: home.name,
    awayClub: away.name,
    homeGoals,
    awayGoals,
    homeShots: 7 + Math.floor(Math.random() * 10) + homeGoals * 2,
    awayShots: 6 + Math.floor(Math.random() * 9) + awayGoals * 2,
    possession: [homePossession, 100 - homePossession],
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards
  };
}
