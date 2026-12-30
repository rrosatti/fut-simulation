import type { Club, CupMatch, LeagueRow } from "../types";
import { settlePenaltyShootout } from "./cupSimulation";

type PlayMatch = (home: Club, away: Club) => { homeGoals: number; awayGoals: number };

const defaultPlay: PlayMatch = (home, away) =>
  home.level >= away.level
    ? { homeGoals: 2, awayGoals: 0 }
    : { homeGoals: 0, awayGoals: 2 };

export function createClubWorldCup(
  leagueTable: LeagueRow[],
  clubs: Club[],
): CupMatch[] {
  const ranked = [...leagueTable].sort(
    (first, second) => second.points - first.points || second.gd - first.gd,
  );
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
