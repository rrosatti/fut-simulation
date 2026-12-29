import { Medal, X } from "lucide-react";
import type { ReactNode } from "react";
import type { Club, Player, SeasonAwards } from "../types";
import { getPlayerAccolades } from "../engine/awards";
import { playerPositionLevels } from "../engine/formations";
import "../player.css";

interface PlayerProfileProps {
  player: Player;
  clubs: Club[];
  seasonAwards?: SeasonAwards[];
  season?: string;
  onClose: () => void;
  actions?: ReactNode;
}

export function PlayerProfile({
  player,
  clubs,
  seasonAwards = [],
  season,
  onClose,
  actions,
}: PlayerProfileProps): JSX.Element {
  const isGoalkeeper = player.position === "GK";
  const yellowCardsToSuspension = 5 - (player.yellowCards % 5);
  const clubName = (clubId: string): string =>
    clubs.find((club) => club.id === clubId)?.name || "Unknown club";
  const accolades = getPlayerAccolades(player.id, seasonAwards);
  const history = [...player.seasonHistory].reverse();
  const positionLevels = playerPositionLevels(player);
  return (
    <div className="player-profile dash-card">
      <div className="profile-head">
        <div>
          <p className="eyebrow">PLAYER PROFILE · {player.position}</p>
          <h2>{player.name}</h2>
          <p>
            Age {player.age} · Level {player.level} · Morale {player.morale}%
          </p>
        </div>
        <button onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <p className="profile-season">
        {season || "Current season"} · {clubName(player.clubId)}
      </p>
      <div className="profile-grid">
        <div>
          <span>Appearances</span>
          <strong>{player.appearances || 0}</strong>
        </div>
        <div>
          <span>Minutes</span>
          <strong>{player.minutesPlayed || 0}</strong>
        </div>
        {isGoalkeeper ? (
          <>
            <div>
              <span>Clean sheets</span>
              <strong>{player.cleanSheets || 0}</strong>
            </div>
            <div>
              <span>Goals conceded</span>
              <strong>{player.goalsConceded || 0}</strong>
            </div>
          </>
        ) : (
          <>
            <div>
              <span>Goals</span>
              <strong>{player.goals}</strong>
            </div>
            <div>
              <span>Assists</span>
              <strong>{player.assists}</strong>
            </div>
          </>
        )}
        <div className="profile-positions">
          <span>Positions</span>
          <strong>
            Natural {player.position} {player.level}
            {positionLevels.length > 0
              ? ` · ${positionLevels.map((alternate) => `${alternate.position} ${alternate.level}`).join(" · ")}`
              : ""}
          </strong>
        </div>
        <div>
          <span>Discipline</span>
          <strong>
            {player.yellowCards}Y / {player.redCards}R ·{" "}
            {yellowCardsToSuspension} to ban
          </strong>
        </div>
        <div>
          <span>Suspension</span>
          <strong>
            {player.suspensionWeeks > 0
              ? `${player.suspensionWeeks} weeks`
              : "Clear"}
          </strong>
        </div>
      </div>
      {accolades.length > 0 && (
        <div className="profile-accolades">
          {accolades.map((accolade) => (
            <span key={accolade}>
              <Medal size={12} /> {accolade}
            </span>
          ))}
        </div>
      )}
      <div className="profile-meta">
        <span>Market value £{player.marketValue}m</span>
        <span>Salary £{player.salary}m</span>
        <span>Contract {player.contractYearsRemaining} years</span>
      </div>
      {actions && <div className="profile-actions">{actions}</div>}
      <div className="career-history">
        <div className="history-head">
          <div>
            <p className="eyebrow">CAREER HISTORY</p>
            <h2>Season by season</h2>
          </div>
          <span className="history-badge">
            {season || "Current season"} in progress
          </span>
        </div>
        {history.length === 0 ? (
          <p className="history-empty">
            No previous seasons recorded yet. History is archived at every
            season rollover.
          </p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Season</th>
                <th>Club</th>
                <th>Apps</th>
                <th>Minutes</th>
                {isGoalkeeper ? (
                  <>
                    <th>Clean sheets</th>
                    <th>Conceded</th>
                  </>
                ) : (
                  <>
                    <th>Goals</th>
                    <th>Assists</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => (
                <tr key={`${entry.season}-${entry.clubId}`}>
                  <td>{entry.season}</td>
                  <td>{clubName(entry.clubId)}</td>
                  <td>{entry.appearances}</td>
                  <td>{entry.minutesPlayed}</td>
                  {isGoalkeeper ? (
                    <>
                      <td>{entry.cleanSheets}</td>
                      <td>{entry.goalsConceded}</td>
                    </>
                  ) : (
                    <>
                      <td>{entry.goals}</td>
                      <td>{entry.assists}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
