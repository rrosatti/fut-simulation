import { useEffect, useRef } from "react";
import type { CareerSave, Club } from "../types";
import "../season-review.css";

interface ReviewProps {
  save: CareerSave;
  clubs: Club[];
  showHistoryButton: boolean;
}

const ordinal = (position: number): string => {
  const suffix =
    position % 100 >= 11 && position % 100 <= 13
      ? "th"
      : ["th", "st", "nd", "rd"][position % 10] || "th";
  return `${position}${suffix}`;
};

export function SeasonReview({ save, clubs, showHistoryButton }: ReviewProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previousSeason = useRef(save.season);
  const summary = save.lastSeasonSummary;
  useEffect(() => {
    if (
      previousSeason.current !== save.season &&
      previousSeason.current === summary?.season
    ) {
      dialog.current?.showModal();
    }
    previousSeason.current = save.season;
  }, [save.season, summary]);

  if (!summary) return null;
  const clubName = (id: string) =>
    clubs.find((club) => club.id === id)?.name ?? id;
  const cup = save.trophyHistory.find(
    (record) =>
      record.season === summary.season && record.competition === "Domestic Cup",
  );
  const clubWorldCup = save.trophyHistory.find(
    (record) =>
      record.season === summary.season &&
      record.competition === "Club World Cup",
  );
  const awards = save.seasonAwards.find(
    (record) => record.season === summary.season,
  );
  const winner = (id?: string) => {
    const player = save.players.find((candidate) => candidate.id === id);
    if (!player) return "Unavailable";
    const stats = player.seasonHistory.find(
      (entry) => entry.season === summary.season,
    );
    if (!stats) return player.name;
    const performance =
      player.position === "GK"
        ? `${stats.cleanSheets} clean sheets · ${stats.goalsConceded} conceded`
        : `${stats.goals} goals · ${stats.assists} assists`;
    return `${player.name} · ${clubName(stats.clubId)} · ${performance}`;
  };

  return (
    <>
      {showHistoryButton && (
        <button
          className="advance-button"
          onClick={() => dialog.current?.showModal()}
        >
          Review {summary.season}
        </button>
      )}
      <dialog
        className="season-review"
        ref={dialog}
        aria-labelledby="review-title"
      >
        <p className="eyebrow">{summary.season} · Season complete</p>
        <h2 id="review-title">{clubName(save.clubId)}</h2>
        <p>
          League position #{summary.managedClubPosition} ·{" "}
          {summary.managedClubPoints} points
        </p>
        {summary.levelBefore !== undefined && (
          <p>
            Club level {summary.levelBefore} → {summary.levelAfter} · Objectives
            met {summary.objectivesMet}/{summary.objectivesTotal}
          </p>
        )}
        <h3>Honours and divisions</h3>
        <p>League champion · {summary.champion}</p>
        {cup && <p>Domestic Cup · {clubName(cup.clubId)}</p>}
        {clubWorldCup && (
          <p>Club World Cup · {clubName(clubWorldCup.clubId)}</p>
        )}
        <p>
          Promoted ·{" "}
          {summary.promoted.length
            ? `${summary.promoted[0]} (${ordinal(
                summary.promotedPosition || 0,
              )} overall, joins Division 1)`
            : "None"}
        </p>
        <p>
          Relegated ·{" "}
          {summary.relegated.length
            ? `${summary.relegated[0]} (${ordinal(
                summary.relegatedPosition || 0,
              )} overall, lowest Division 1 finisher)`
            : "None"}
        </p>
        {awards && (
          <>
            <h3>Season awards</h3>
            <p>
              Player of the season · {winner(awards.playerOfTheSeasonPlayerId)}
            </p>
            <p>Golden Boot · {winner(awards.goldenBootPlayerId)}</p>
            <p>Golden Glove · {winner(awards.goldenGlovePlayerId)}</p>
          </>
        )}
        {!!summary.promotedYouth?.length && (
          <>
            <h3>Youth promoted</h3>
            {summary.promotedYouth.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </>
        )}{" "}
        {!!summary.youngsters?.length && (
          <>
            <h3>Young players to watch</h3>
            {summary.youngsters.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </>
        )}{" "}
        <form method="dialog">
          <button className="primary">Continue to {save.season}</button>
        </form>
      </dialog>
    </>
  );
}
