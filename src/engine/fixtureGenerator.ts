import type { Club, Fixture } from "../types";

export function generateLeagueFixtures(clubs: Club[]): Fixture[] {
  if (clubs.length < 2) return [];
  const rotation: Array<string | null> = [...clubs.map((club) => club.id)];
  if (rotation.length % 2 !== 0) rotation.push(null);
  const rounds = rotation.length - 1;
  const fixtures: Fixture[] = [];
  let current = [...rotation];

  for (let round = 0; round < rounds; round += 1) {
    for (let index = 0; index < current.length / 2; index += 1) {
      const first = current[index];
      const second = current[current.length - 1 - index];
      if (!first || !second) continue;
      fixtures.push({
        id: `md-${round + 1}-${index}`,
        matchday: round + 1,
        leg: 1,
        homeClubId: round % 2 === 0 ? first : second,
        awayClubId: round % 2 === 0 ? second : first,
        played: false,
      });
    }
    current = [
      current[0],
      current[current.length - 1]!,
      ...current.slice(1, -1),
    ];
  }

  const firstLeg = [...fixtures];
  firstLeg.forEach((fixture) =>
    fixtures.push({
      ...fixture,
      id: `${fixture.id}-return`,
      matchday: fixture.matchday + rounds,
      leg: 2,
      homeClubId: fixture.awayClubId,
      awayClubId: fixture.homeClubId,
    }),
  );
  return fixtures;
}
