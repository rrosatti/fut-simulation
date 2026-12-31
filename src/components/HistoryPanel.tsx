import { BookOpen, CalendarDays, Trophy } from "lucide-react";
import type { CareerSave, Club, MatchResult, TransferHistoryRecord, CoachHistoryRecord } from "../types";
import "../history.css";

interface HistoryPanelProps {
  save: CareerSave;
  clubs: Club[];
}

export function HistoryPanel({ save, clubs }: HistoryPanelProps): JSX.Element {
  const managedClub = clubs.find((club) => club.id === save.clubId);
  const managedMatches = save.matchHistory.filter(
    (result) =>
      result.homeClub === managedClub?.name ||
      result.awayClub === managedClub?.name,
  );
  const recent = [...managedMatches].reverse().slice(0, 12);
  const clubTrophies = (save.trophyHistory || [])
    .filter((trophy) => trophy.clubId === save.clubId)
    .reverse();
  const label = (name: string): string =>
    clubs.find((club) => club.name === name)?.short || name;
  const outcome = (result: MatchResult): string => {
    const isHome = result.homeClub === managedClub?.name;
    const scored = isHome ? result.homeGoals : result.awayGoals;
    const conceded = isHome ? result.awayGoals : result.homeGoals;
    return scored === conceded ? "D" : scored > conceded ? "W" : "L";
  };

  return (
    <div className="history-stack">
      <div className="history-hero">
        <div>
          <p className="eyebrow">Career archive · {save.season}</p>
          <h2>Your story so far</h2>
          <p>Every result, decision, and season milestone will live here.</p>
        </div>
        <BookOpen size={34} />
      </div>
      <div className="history-grid">
        <div className="dash-card history-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Latest results</p>
              <h2>Match history</h2>
            </div>
            <span className="competition">{managedMatches.length} MATCHES</span>
          </div>
          {recent.length === 0 ? (
            <div className="history-empty">
              No matches have been played yet.
            </div>
          ) : (
            <div className="history-list">
              {recent.map((result, index) => (
                <div
                  className="history-row"
                  key={`${result.homeClub}-${result.awayClub}-${result.matchday || index}`}
                >
                  <span
                    className={`result-pill ${outcome(result).toLowerCase()}`}
                  >
                    {outcome(result)}
                  </span>
                  <span className="history-round">
                    <CalendarDays size={13} /> {result.competition || "League"}{" "}
                    · MD {result.matchday || "-"}
                  </span>
                  <strong>
                    {label(result.homeClub)}{" "}
                    <b>
                      {result.homeGoals} — {result.awayGoals}
                    </b>{" "}
                    {label(result.awayClub)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="dash-card milestones-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Career milestones</p>
              <h2>Trophy room</h2>
            </div>
            <span className="competition">{clubTrophies.length} TROPHIES</span>
          </div>
          {clubTrophies.length === 0 ? (
            <div className="milestone">
              <strong>No major trophies yet</strong>
              <span>
                League, domestic cup, and Club World Cup winners will be
                archived here.
              </span>
            </div>
          ) : (
            clubTrophies.map((trophy) => (
              <div
                className="milestone trophy-row"
                key={`${trophy.season}-${trophy.competition}`}
              >
                <strong>
                  <Trophy size={13} /> {trophy.competition}
                </strong>
                <span>Won in {trophy.season}</span>
              </div>
            ))
          )}
          <div className="milestone">
            <strong>League campaign</strong>
            <span>Season {save.season} in progress</span>
          </div>
          <div className="milestone">
            <strong>Domestic cup</strong>
            <span>Knockout stage in progress</span>
          </div>
          <div className="milestone">
            <strong>Club record</strong>
            <span>
              {
                managedMatches.filter(
                  (result) => result.homeGoals !== result.awayGoals,
                ).length
              }{" "}
              decisive results recorded
            </span>
          </div>
        </div>
      </div>
      <div className="dash-card transfer-history">
        <div className="card-head">
          <div>
            <p className="eyebrow">Negotiation archive</p>
            <h2>Transfer history</h2>
          </div>
          <span className="competition">
            {save.transferHistory.length} TRANSFERS
          </span>
        </div>
        {save.transferHistory.length === 0 ? (
          <div className="history-empty">
            No transfers recorded yet.
          </div>
        ) : (
          save.transferHistory
            .slice()
            .reverse()
            .map((record) => (
              <div className="history-transfer" key={`${record.date}-${record.playerId}`}>
                <strong>
                  {record.playerName}
                </strong>
                <span>
                  {record.type === "loan"
                    ? "Loan"
                    : "Transfer"}{" "}
                  · £{record.amount}m · {record.fromClubId} → {record.toClubId}
                </span>
              </div>
            ))
        )}
      </div>
      <div className="dash-card coach-history">
        <div className="card-head">
          <div>
            <p className="eyebrow">Management archive</p>
            <h2>Coach history</h2>
          </div>
          <span className="competition">
            {save.coachHistory.length} APPOINTMENTS
          </span>
        </div>
        {save.coachHistory.length === 0 ? (
          <div className="history-empty">
            No coaching appointments recorded yet.
          </div>
        ) : (
          save.coachHistory
            .slice()
            .reverse()
            .map((record) => (
              <div className="history-coach" key={`${record.date}-${record.coachName}`}>
                <strong>
                  {record.coachName}
                </strong>
                <span>
                  Appointed · £{record.fee}m · {record.season}
                </span>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
