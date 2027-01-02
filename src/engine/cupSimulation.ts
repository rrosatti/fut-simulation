import { simulateMatch } from "./matchSimulation";
import type { Club, CupMatch, CupRound } from "../types";

const ROUND_ORDER: CupRound[] = [
  "Round of 32",
  "Round of 16",
  "Quarter-final",
  "Semi-final",
  "Final",
];

export const rounds: CupMatch["round"][] = ROUND_ORDER;

function roundMatches(
  matches: CupMatch[],
  country: string | undefined,
  round: CupRound,
): CupMatch[] {
  return matches
    .filter(
      (m) => (m.country ?? "") === (country ?? "") && m.round === round,
    )
    .sort((a, b) => a.id.localeCompare(b.id));
}

function winnerFromMatch(match: CupMatch | undefined): string | undefined {
  return match?.winnerClubId;
}

export function propagateCupWinners(matches: CupMatch[]): CupMatch[] {
  const next = matches.map((match) => ({ ...match }));
  const countries = [...new Set(next.map((m) => m.country ?? ""))];
  for (const country of countries) {
    for (let r = 0; r < ROUND_ORDER.length - 1; r++) {
      const current = roundMatches(next, country, ROUND_ORDER[r]);
      const upcoming = roundMatches(next, country, ROUND_ORDER[r + 1]);
      upcoming.forEach((match, i) => {
        const homeWinner = winnerFromMatch(current[i * 2]);
        const awayWinner = winnerFromMatch(current[i * 2 + 1]);
        if (homeWinner) {
          match.homeClubId = homeWinner;
          delete match.homeLabel;
        }
        if (awayWinner) {
          match.awayClubId = awayWinner;
          delete match.awayLabel;
        }
      });
    }
  }
  return next;
}

export function isCupMatchReady(
  match: CupMatch,
  clubs?: Club[],
): boolean {
  if (
    match.status !== "scheduled" ||
    !match.homeClubId ||
    !match.awayClubId
  ) {
    return false;
  }
  if (!clubs) return true;
  return (
    clubs.some((club) => club.id === match.homeClubId) &&
    clubs.some((club) => club.id === match.awayClubId)
  );
}

export function findReadyCupRound(
  matches: CupMatch[],
  clubs?: Club[],
): CupRound | undefined {
  return ROUND_ORDER.find((candidate) =>
    matches.some(
      (match) => match.round === candidate && isCupMatchReady(match, clubs),
    ),
  );
}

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

// Cups are played mid-week across the whole season. Each round becomes ready
// after an additional 6 league matchdays.
const CUP_ROUND_DAY: Record<CupRound, number> = {
  "Round of 32": 6,
  "Round of 16": 12,
  "Quarter-final": 18,
  "Semi-final": 24,
  "Final": 30,
};

export function cupAfterMatchday(
  matches: CupMatch[],
  day: number,
  clubs?: Club[],
): CupRound | undefined {
  const round = findReadyCupRound(matches, clubs);
  return round && day >= CUP_ROUND_DAY[round] ? round : undefined;
}

export function simulateCupRound(
  matches: CupMatch[],
  clubs: Club[],
  play = (
    home: Club,
    away: Club,
    _match?: CupMatch,
  ): { homeGoals: number; awayGoals: number } =>
    simulateMatch(home, away),
): CupMatch[] {
  const round = findReadyCupRound(matches, clubs);
  if (!round) return matches;
  const next = propagateCupWinners(matches);
  next
    .filter((match) => match.round === round && isCupMatchReady(match, clubs))
    .forEach((match) => {
      const home = clubs.find((club) => club.id === match.homeClubId);
      const away = clubs.find((club) => club.id === match.awayClubId);
      if (!home || !away) return;
      const result = play(home, away, match);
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
  return propagateCupWinners(next);
}
