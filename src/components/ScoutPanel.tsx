import { Search } from "lucide-react";
import type { Club, Player, Scout } from "../types";
import { formatMoneyMillions } from "../format";
import {
  normalizeScoutLeague,
  scoutReach,
  scoutRecommendations,
  scoutingLeagues,
} from "../engine/scouting";
import { ClubBadge } from "./ClubBadge";
import "../scouting.css";

interface ScoutPanelProps {
  scouts: Scout[];
  candidates: Scout[];
  players: Player[];
  clubs: Club[];
  currentClub: Club;
  ignoredPlayerIds: string[];
  onPlayerSelect: (player: Player) => void;
  onAssign: (scoutId: string, league: string) => void;
  onHire: (scout: Scout) => void;
  onFire: (scoutId: string) => void;
}

export function ScoutPanel({
  scouts,
  candidates,
  players,
  clubs,
  currentClub,
  ignoredPlayerIds,
  onPlayerSelect,
  onAssign,
  onHire,
  onFire,
}: ScoutPanelProps): JSX.Element {
  const leagues = scoutingLeagues(clubs);
  const reports = scouts.map((scout) => ({
    scout,
    league: normalizeScoutLeague(scout.assignedLeague, clubs),
    recommendations: scoutRecommendations(
      [scout],
      players,
      clubs,
      currentClub,
      ignoredPlayerIds,
    ),
  }));
  const availableCandidates = candidates.filter(
    (candidate) => !scouts.some((scout) => scout.id === candidate.id),
  );
  const scoutingFull = scouts.length >= 5;
  return (
    <div className="scouting-stack">
      <div className="scout-header">
        <div>
          <p className="eyebrow">
            Scouting department · {scouts.length}/5 scouts
          </p>
          <h2>Find the next difference-maker</h2>
          <p>
            Assign scouts to a league and receive a shortlist of players from
            that competition within their reach.
          </p>
        </div>
        <Search size={34} />
      </div>
      <div className="scout-grid">
        {scouts.map((scout) => (
          <div className="scout-card" key={scout.id}>
            <div className="scout-avatar">
              {scout.name
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </div>
            <div>
              <strong>{scout.name}</strong>
              <span>
                Level {scout.level} · reaches level {scoutReach(scout.level)} ·{" "}
                {formatMoneyMillions(scout.salary)} per season
              </span>
            </div>
            <div className="scout-controls">
              <select
                value={normalizeScoutLeague(scout.assignedLeague, clubs)}
                onChange={(event) => onAssign(scout.id, event.target.value)}
              >
                {leagues.map((league) => (
                  <option key={league} value={league}>
                    {league}
                  </option>
                ))}
              </select>
              <button onClick={() => onFire(scout.id)}>Fire</button>
            </div>
          </div>
        ))}
      </div>
      <div className="dash-card scout-report">
        <div className="card-head">
          <div>
            <p className="eyebrow">Scout market</p>
            <h2>Available scouts</h2>
          </div>
          <span className="competition">
            {scoutingFull ? "DEPARTMENT FULL" : "HIRING OPEN"}
          </span>
        </div>
        {availableCandidates.length ? (
          <div className="scout-grid candidate-grid">
            {availableCandidates.map((candidate) => {
              const appointmentFee =
                Math.round(candidate.salary * 0.75 * 100) / 100;
              return (
                <div className="scout-card candidate" key={candidate.id}>
                  <div className="scout-avatar">
                    {candidate.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </div>
                  <div>
                    <strong>{candidate.name}</strong>
                    <span>
                      Level {candidate.level} ·{" "}
                      {normalizeScoutLeague(candidate.assignedLeague, clubs)} ·{" "}
                      {formatMoneyMillions(candidate.salary)} per season
                    </span>
                  </div>
                  <div className="scout-controls">
                    <button
                      disabled={scoutingFull}
                      onClick={() => onHire(candidate)}
                    >
                      Hire
                    </button>
                    <small>
                      Appointment fee {formatMoneyMillions(appointmentFee)}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="scout-empty">
            No more scouts are available in this market.
          </p>
        )}
      </div>
      {reports.length === 0 && (
        <div className="dash-card scout-report">
          <div className="card-head">
            <div>
              <p className="eyebrow">Scout reports</p>
              <h2>No scouts employed</h2>
            </div>
            <span className="competition">SCOUT REPORT</span>
          </div>
          <p className="scout-empty">
            Hire a scout to start receiving league-specific recommendations.
          </p>
        </div>
      )}
      {reports.map(({ scout, league, recommendations }) => (
        <div className="dash-card scout-report" key={scout.id}>
          <div className="card-head">
            <div>
              <p className="eyebrow">
                {scout.name} · Level {scout.level} scout
              </p>
              <h2>{league}</h2>
            </div>
            <span className="competition">SCOUT REPORT</span>
          </div>
          {recommendations.map(({ player, club }) => (
            <div className="scout-target" key={player.id}>
              <ClubBadge club={club} small />
              <button
                className="scout-target-details"
                onClick={() => onPlayerSelect(player)}
              >
                <strong>{player.name}</strong>
                <span>
                  {player.position} · {player.age} years · Level {player.level}
                  {club ? ` · ${club.short}` : ""}
                </span>
              </button>
              <b>{formatMoneyMillions(player.marketValue)}</b>
            </div>
          ))}
          {recommendations.length === 0 && (
            <p className="scout-empty">
              No unignored targets in {league} within this scout's reach.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
