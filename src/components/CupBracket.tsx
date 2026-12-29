import { Trophy } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import type { Club, CupMatch } from "../types";
import "../cup.css";

interface CupBracketProps {
  matches: CupMatch[];
  clubs: Club[];
}

export function CupBracket({ matches, clubs }: CupBracketProps): JSX.Element {
  const label = (clubId?: string, fallback?: string): JSX.Element => {
    const club = clubs.find((item) => item.id === clubId);
    return club ? (
      <span className="cup-team">
        <ClubBadge club={club} small />
        {club.name}
      </span>
    ) : (
      <span className="cup-team pending">{fallback}</span>
    );
  };
  const score = (match: CupMatch): JSX.Element => {
    if (match.status !== "played") return <span>vs</span>;
    if (
      match.homePenalties === undefined ||
      match.awayPenalties === undefined
    ) {
      return (
        <span>
          {match.homeGoals} — {match.awayGoals}
        </span>
      );
    }
    const winner = clubs.find((club) => club.id === match.winnerClubId);
    return (
      <span>
        {match.homeGoals} — {match.awayGoals}
        <small className="cup-penalties">
          {winner?.short} won {match.homePenalties}–{match.awayPenalties} on
          penalties
        </small>
      </span>
    );
  };

  return (
    <div className="dash-card cup-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">Domestic cup · knockout draw</p>
          <h2>
            <Trophy size={18} /> Cup bracket
          </h2>
        </div>
        <span>Midweek after league days 3, 6 and 9</span>
      </div>
      <div className="cup-rounds">
        {(["Quarter-final", "Semi-final", "Final"] as const).map((round) => (
          <div className="cup-round" key={round}>
            <p className="eyebrow">{round}</p>
            {matches
              .filter((match) => match.round === round)
              .map((match) => (
                <div className="cup-match" key={match.id}>
                  {label(match.homeClubId, match.homeLabel)}
                  {score(match)}
                  {label(match.awayClubId, match.awayLabel)}
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
