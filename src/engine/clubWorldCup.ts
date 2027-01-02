import type { Club, CupMatch, LeagueRow } from "../types";
import { settlePenaltyShootout } from "./cupSimulation";
import { compareLeagueRows } from "./leagueTable";

type PlayMatch = (
  home: Club,
  away: Club,
) => { homeGoals: number; awayGoals: number };

const defaultPlay: PlayMatch = (home, away) =>
  home.level >= away.level
    ? { homeGoals: 2, awayGoals: 0 }
    : { homeGoals: 0, awayGoals: 2 };

export function createClubWorldCup(
  leagueTable: LeagueRow[],
  clubs: Club[],
): CupMatch[] {
  const ranked = [...leagueTable].sort(compareLeagueRows);
  // Group clubs by country
  const byCountry: Record<string, Club[]> = {};
  for (const club of clubs) {
    (byCountry[club.country] ??= []).push(club);
  }
  const countries = Object.keys(byCountry);

  // If only one country in the dataset, fall back to existing top-4 behavior
  if (countries.length <= 1) {
    const top4Names = ranked.slice(0, 4).map((row) => row.club);
    const top4Clubs = top4Names
      .map((name) => clubs.find((club) => club.name === name))
      .filter(Boolean) as Club[];

    const club1 = top4Clubs[0]?.id;
    const club2 = top4Clubs[1]?.id;
    const club3 = top4Clubs[2]?.id;
    const club4 = top4Clubs[3]?.id;

    return [
      {
        id: "cwc-sf-1",
        round: "Semi-final",
        homeClubId: club1,
        awayClubId: club4 || club2,
        status: "scheduled",
      },
      {
        id: "cwc-sf-2",
        round: "Semi-final",
        homeClubId: club2,
        awayClubId: club3 || club1,
        status: "scheduled",
      },
      {
        id: "cwc-final",
        round: "Final",
        homeLabel: "SF1 Winner",
        awayLabel: "SF2 Winner",
        status: "scheduled",
      },
    ];
  }

  // Multiple countries: qualify top 2 clubs per country
  const qualifiedByCountry: Record<string, string[]> = {};
  for (const country of countries) {
    const clibs = byCountry[country];
    const rankedClibs = [...clibs].sort((a, b) => b.level - a.level);
    const selected = rankedClibs.slice(0, 2);
    qualifiedByCountry[country] = selected.map((c) => c.id);
  }
  const totalQualified = Object.values(qualifiedByCountry).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );

  if (totalQualified < 2) return [];

  // Build bracket using qualified clubs (same semi-final + final structure)
  const allQualified = Object.values(qualifiedByCountry).flat();
  // Take top 4 qualified for semi-finals
  const top4Qualified = allQualified.slice(0, 4);
  const club1 = clubs.find((c) => c.id === top4Qualified[0])?.id;
  const club2 = clubs.find((c) => c.id === top4Qualified[1])?.id;
  const club3 = clubs.find((c) => c.id === top4Qualified[2])?.id;
  const club4 = clubs.find((c) => c.id === top4Qualified[3])?.id;

  return [
    {
      id: "cwc-sf-1",
      round: "Semi-final",
      homeClubId: club1,
      awayClubId: club4 || club2,
      status: "scheduled",
    },
    {
      id: "cwc-sf-2",
      round: "Semi-final",
      homeClubId: club2,
      awayClubId: club3 || club1,
      status: "scheduled",
    },
    {
      id: "cwc-final",
      round: "Final",
      homeLabel: "SF1 Winner",
      awayLabel: "SF2 Winner",
      status: "scheduled",
    },
  ];
}

export function simulateClubWorldCup(
  matches: CupMatch[],
  clubs: Club[],
  play: PlayMatch = defaultPlay,
): { matches: CupMatch[]; winnerClubId?: string } {
  const next = matches.map((match) => ({ ...match }));

  next
    .filter(
      (match) =>
        match.round === "Semi-final" &&
        match.status === "scheduled" &&
        match.homeClubId &&
        match.awayClubId,
    )
    .forEach((match) => {
      const home = clubs.find((club) => club.id === match.homeClubId)!;
      const away = clubs.find((club) => club.id === match.awayClubId)!;
      const result = play(home, away);
      const settled = settlePenaltyShootout(
        { ...match, homeGoals: result.homeGoals, awayGoals: result.awayGoals },
        home,
        away,
      );
      match.homeGoals = settled.homeGoals;
      match.awayGoals = settled.awayGoals;
      match.homePenalties = settled.homePenalties;
      match.awayPenalties = settled.awayPenalties;
      match.winnerClubId =
        settled.winnerClubId ??
        (result.homeGoals > result.awayGoals ? home.id : away.id);
      match.status = "played";
    });

  const sf1Winner = next.find((match) => match.id === "cwc-sf-1")?.winnerClubId;
  const sf2Winner = next.find((match) => match.id === "cwc-sf-2")?.winnerClubId;

  const final = next.find((match) => match.id === "cwc-final");
  if (final && sf1Winner && sf2Winner) {
    final.homeClubId = sf1Winner;
    final.awayClubId = sf2Winner;
    delete final.homeLabel;
    delete final.awayLabel;
    const home = clubs.find((club) => club.id === sf1Winner)!;
    const away = clubs.find((club) => club.id === sf2Winner)!;
    const result = play(home, away);
    const settled = settlePenaltyShootout(
      { ...final, homeGoals: result.homeGoals, awayGoals: result.awayGoals },
      home,
      away,
    );
    final.homeGoals = settled.homeGoals;
    final.awayGoals = settled.awayGoals;
    final.homePenalties = settled.homePenalties;
    final.awayPenalties = settled.awayPenalties;
    final.winnerClubId =
      settled.winnerClubId ??
      (result.homeGoals > result.awayGoals ? home.id : away.id);
    final.status = "played";
  }

  return { matches: next, winnerClubId: final?.winnerClubId };
}
