import { simulateMatch } from "./matchSimulation";
import type { Club, CupMatch } from "../types";

const rounds: CupMatch["round"][] = ["Quarter-final", "Semi-final", "Final"];

export function settlePenaltyShootout(
  match: CupMatch,
  home: Club,
  away: Club,
): CupMatch {
  if ((match.homeGoals || 0) !== (match.awayGoals || 0)) return match;
  const homeWins = Math.random() < home.level / (home.level + away.level);
  const winningScore = 3 + Math.floor(Math.random() * 3);
  const losingScore = 1 + Math.floor(Math.random() * (winningScore - 1));
  const homePenalties = homeWins ? winningScore : losingScore;
  const awayPenalties = homeWins ? losingScore : winningScore;
  return {
    ...match,
    homePenalties,
    awayPenalties,
    winnerClubId: homeWins ? home.id : away.id,
  };
}

export function cupAfterMatchday(matches: CupMatch[], day: number) {
  const round = rounds.find((candidate) =>
    matches.some(
      (match) =>
        match.round === candidate &&
        match.status === "scheduled" &&
        match.homeClubId &&
        match.awayClubId,
    ),
  );
  return round && day >= (rounds.indexOf(round) + 1) * 3 ? round : undefined;
}

export function simulateCupRound(
  matches: CupMatch[],
  clubs: Club[],
  play = (home: Club, away: Club) => simulateMatch(home, away),
): CupMatch[] {
  const round = rounds.find((candidate) =>
    matches.some(
      (match) =>
        match.round === candidate &&
        match.status === "scheduled" &&
        match.homeClubId &&
        match.awayClubId,
    ),
  );
  if (!round) return matches;
  const next = matches.map((match) => ({ ...match }));
  next
    .filter(
      (match) =>
        match.round === round &&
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
  const winner = (id: string): string | undefined =>
    next.find((match) => match.id === id)?.winnerClubId;
  if (round === "Quarter-final") {
    const semi1 = next.find((match) => match.id === "cup-sf-1");
    const semi2 = next.find((match) => match.id === "cup-sf-2");
    if (semi1) {
      semi1.awayClubId = winner("cup-qf-2");
      delete semi1.awayLabel;
    }
    if (semi2) {
      semi2.awayClubId = winner("cup-qf-1");
      delete semi2.awayLabel;
    }
  }
  if (round === "Semi-final") {
    const final = next.find((match) => match.id === "cup-final");
    if (final) {
      final.homeClubId = winner("cup-sf-1");
      final.awayClubId = winner("cup-sf-2");
      delete final.homeLabel;
      delete final.awayLabel;
    }
  }
  return next;
}
