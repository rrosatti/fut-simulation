import type { BoardObjective, CareerSave, Club, Coach } from "../types";

export function updateCoachAttributes(
  coach: Coach,
  save: CareerSave,
  club: Club,
): Coach {
  const standing = save.leagueTable.find((row) => row.club === club.name);
  const position = standing?.pos || 20;
  const points = standing?.points || 0;
  const matchday = save.currentMatchday;
  const confidence = save.boardConfidence;
  const budget = save.economy.budget;

  const ppg = matchday > 0 ? points / matchday : 0;
  const positionFactor = Math.max(0, (20 - position) / 20);
  const confidenceFactor = confidence / 100;
  const financialFactor = Math.min(1, Math.max(0, budget / 50));

  const jobSecurityDelta =
    (ppg - 1.2) * 5 +
    positionFactor * 10 +
    confidenceFactor * 10 +
    financialFactor * 5;

  const ratingDelta =
    (ppg - 1.1) * 2 +
    positionFactor * 2 +
    (save.boardObjectives.filter((o) => o.completed).length / 3) * 2;

  const nextRating = Math.min(
    100,
    Math.max(30, Math.round(coach.rating + ratingDelta)),
  );
  const nextJobSecurity = Math.min(
    100,
    Math.max(0, Math.round(coach.jobSecurity + jobSecurityDelta)),
  );
  const salary =
    Math.round(
      Math.max(
        0.2,
        nextRating * 0.02 +
          (nextJobSecurity - 50) * 0.004 +
          positionFactor * 0.2,
      ) * 10,
    ) / 10;

  return {
    ...coach,
    jobSecurity: nextJobSecurity,
    rating: nextRating,
    salary,
    contractYears: Math.max(
      0,
      coach.contractYears - (save.currentMatchday >= 38 ? 1 : 0),
    ),
  };
}

export function createBoardObjectives(clubLevel = 65): BoardObjective[] {
  const positionTarget = Math.min(
    20,
    Math.max(1, Math.round(24 - clubLevel / 3)),
  );
  const pointsTarget = Math.min(40, Math.max(6, Math.round(clubLevel * 0.3)));
  const cupTarget = Math.min(3, Math.max(1, Math.round(clubLevel / 30)));
  return [
    {
      id: "league-position",
      title: "League finish",
      description: `Finish the season in the top ${positionTarget}.`,
      target: positionTarget,
      current: 20,
      unit: "place",
      completed: false,
      reward: 8,
    },
    {
      id: "league-points",
      title: "Points target",
      description: `Reach ${pointsTarget} league points.`,
      target: pointsTarget,
      current: 0,
      unit: "points",
      completed: false,
      reward: 5,
    },
    {
      id: "cup-progress",
      title: "Cup progress",
      description:
        cupTarget === 3
          ? "Win the domestic cup."
          : cupTarget === 2
            ? "Reach the domestic cup semi-final."
            : "Reach the domestic cup quarter-final.",
      target: cupTarget,
      current: 0,
      unit: "rounds",
      completed: false,
      reward: 6,
    },
  ];
}

function cupProgress(save: CareerSave): number {
  if (
    save.cupMatches.some(
      (match) => match.round === "Final" && match.status === "played",
    )
  )
    return 3;
  if (
    save.cupMatches.some(
      (match) => match.round === "Semi-final" && match.status === "played",
    )
  )
    return 2;
  if (
    save.cupMatches.some(
      (match) => match.round === "Quarter-final" && match.status === "played",
    )
  )
    return 1;
  return 0;
}

export function refreshBoard(save: CareerSave, club: Club): CareerSave {
  const standing = save.leagueTable.find((row) => row.club === club.name);
  const position = standing?.pos || 20;
  const points = standing?.points || 0;
  const cup = cupProgress(save);
  const boardObjectives = save.boardObjectives.map((objective) => {
    const current =
      objective.id === "league-position"
        ? position
        : objective.id === "league-points"
          ? points
          : cup;
    const completed =
      objective.id === "league-position"
        ? current <= objective.target
        : current >= objective.target;
    return { ...objective, current, completed };
  });
  const completedCount = boardObjectives.filter(
    (objective) => objective.completed,
  ).length;
  const confidenceDelta = completedCount >= 2 ? 1 : position <= 8 ? 0 : -1;
  const updatedCoach = updateCoachAttributes(save.coach, save, club);
  return {
    ...save,
    boardObjectives,
    boardConfidence: Math.min(
      100,
      Math.max(0, save.boardConfidence + confidenceDelta),
    ),
    coach: updatedCoach,
  };
}
