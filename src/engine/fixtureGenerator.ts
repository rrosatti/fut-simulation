import type { Club, Fixture } from "../types";

function generateDivisionFixtures(
  divisionClubs: Club[],
  country: string,
  division: number,
): Fixture[] {
  if (divisionClubs.length < 2) return [];
  const rotation: Array<string | null> = [
    ...divisionClubs.map((club) => club.id),
  ];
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
        id: `${country}-d${division}-md-${round + 1}-${index}`,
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

export function generateLeagueFixtures(
  clubs: Club[],
  country?: string,
): Fixture[] {
  const targetClubs = country
    ? clubs.filter((club) => club.country === country)
    : clubs;

  const byCountry: Record<string, Club[]> = {};
  for (const club of targetClubs) {
    (byCountry[club.country] ??= []).push(club);
  }

  const allFixtures: Fixture[] = [];
  for (const [ctry, clubsInCountry] of Object.entries(byCountry)) {
    const div1 = clubsInCountry.filter((c) => c.division === 1);
    const div2 = clubsInCountry.filter((c) => c.division === 2);
    allFixtures.push(...generateDivisionFixtures(div1, ctry, 1));
    allFixtures.push(...generateDivisionFixtures(div2, ctry, 2));
  }

  return allFixtures;
}

export function getCountryFixtures(
  fixtures: Fixture[],
  clubs: Club[],
  country: string,
): Fixture[] {
  const countryClubIds = new Set(
    clubs.filter((club) => club.country === country).map((club) => club.id),
  );
  return fixtures.filter(
    (f) => countryClubIds.has(f.homeClubId) && countryClubIds.has(f.awayClubId),
  );
}
