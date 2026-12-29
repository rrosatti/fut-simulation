import type { BoardObjective, CareerSave, Club } from "../types";

export function createBoardObjectives(clubLevel = 65): BoardObjective[] {
  const elite = clubLevel >= 75;
  const ambitious = clubLevel >= 65;
  const positionTarget = elite ? 2 : ambitious ? 4 : 6;
  const pointsTarget = elite ? 24 : ambitious ? 18 : 12;
  const cupTarget = elite ? 3 : ambitious ? 2 : 1;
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
  return {
    ...save,
    boardObjectives,
    boardConfidence: Math.min(
      100,
      Math.max(0, save.boardConfidence + confidenceDelta),
    ),
  };
}
