import type { Player, SeasonAwards } from "../types";

export function computeSeasonAwards(
  players: Player[],
  season: string,
): SeasonAwards {
  const goldenBoot = [...players].sort(
    (first, second) =>
      second.goals - first.goals || second.assists - first.assists,
  )[0];
  const goldenGlove = [...players]
    .filter((player) => player.position === "GK")
    .sort(
      (first, second) =>
        (second.cleanSheets || 0) - (first.cleanSheets || 0) ||
        (first.goalsConceded || 0) - (second.goalsConceded || 0),
    )[0];
  const playerOfTheSeason = [...players]
    .map((player) => ({
      player,
      score: player.goals * 4 + player.assists * 2 + player.level,
    }))
    .sort((first, second) => second.score - first.score)[0]?.player;
  return {
    season,
    goldenBootPlayerId: goldenBoot?.id,
    goldenGlovePlayerId: goldenGlove?.id,
    playerOfTheSeasonPlayerId: playerOfTheSeason?.id,
  };
}

export function getPlayerAccolades(
  playerId: string,
  seasonAwards: SeasonAwards[],
): string[] {
  return seasonAwards.flatMap((award) => {
    const titles: string[] = [];
    if (award.goldenBootPlayerId === playerId)
      titles.push(`Golden Boot ${award.season}`);
    if (award.goldenGlovePlayerId === playerId)
      titles.push(`Golden Glove ${award.season}`);
    if (award.playerOfTheSeasonPlayerId === playerId)
      titles.push(`Player of the Season ${award.season}`);
    return titles;
  });
}
