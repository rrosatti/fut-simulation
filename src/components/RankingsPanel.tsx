import { useState } from "react";
import { Trophy } from "lucide-react";
import type { Club, LeagueRow, Player, TrophyRecord } from "../types";
import {
  computeClubRankings,
  computePlayerRankings,
} from "../engine/rankings";
import { ClubBadge } from "./ClubBadge";
import "../awards.css";

interface RankingsPanelProps {
  clubs: Club[];
  players: Player[];
  leagueTable: LeagueRow[];
  trophyHistory: TrophyRecord[];
  onPlayerSelect: (player: Player) => void;
}

export function RankingsPanel({
  clubs,
  players,
  leagueTable,
  trophyHistory,
  onPlayerSelect,
}: RankingsPanelProps): JSX.Element {
  const [metric, setMetric] = useState<"goals" | "assists" | "cleanSheets">(
    "goals",
  );
  const clubRankings = computeClubRankings(clubs, leagueTable, trophyHistory);
  const playerRankings = computePlayerRankings(players, clubs, metric);

  return (
    <div className="dash-card awards-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">WORLD STANDINGS</p>
          <h2>Rankings & Leaderboards</h2>
        </div>
        <Trophy size={28} />
      </div>

      <div className="awards-stack" style={{ display: "grid", gap: "20px", marginTop: "15px" }}>
        <div className="dash-card" style={{ margin: 0 }}>
          <div className="card-head">
            <div>
              <p className="eyebrow">Clubs</p>
              <h2>Power rankings</h2>
            </div>
            <span className="competition">GLOBAL</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>CLUB</th>
                <th>DIV</th>
                <th>LVL</th>
                <th>PTS</th>
                <th>TROPHIES</th>
                <th>SCORE</th>
              </tr>
            </thead>
            <tbody>
              {clubRankings.map((row) => (
                <tr key={row.club.id}>
                  <td>{row.pos}</td>
                  <td>
                    <span className="table-club">
                      <ClubBadge club={row.club} small />
                      {row.club.name}
                    </span>
                  </td>
                  <td>Div {row.club.division}</td>
                  <td>{row.club.level}</td>
                  <td>{row.points}</td>
                  <td>{row.trophies}</td>
                  <td>
                    <b>{row.score}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dash-card" style={{ margin: 0 }}>
          <div className="card-head">
            <div>
              <p className="eyebrow">Players</p>
              <h2>Individual leaderboards</h2>
            </div>
            <div className="offer-actions" style={{ display: "flex", gap: "6px" }}>
              <button
                className={metric === "goals" ? "primary" : ""}
                onClick={() => setMetric("goals")}
              >
                Goals
              </button>
              <button
                className={metric === "assists" ? "primary" : ""}
                onClick={() => setMetric("assists")}
              >
                Assists
              </button>
              <button
                className={metric === "cleanSheets" ? "primary" : ""}
                onClick={() => setMetric("cleanSheets")}
              >
                Clean Sheets
              </button>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>PLAYER</th>
                <th>CLUB</th>
                <th>POS</th>
                <th>LVL</th>
                <th>
                  {metric === "goals"
                    ? "GOALS"
                    : metric === "assists"
                      ? "ASSISTS"
                      : "CLEAN SHEETS"}
                </th>
              </tr>
            </thead>
            <tbody>
              {playerRankings.slice(0, 10).map((row) => (
                <tr key={row.player.id}>
                  <td>{row.pos}</td>
                  <td>
                    <button
                      className="player-name-button"
                      onClick={() => onPlayerSelect(row.player)}
                    >
                      <strong>{row.player.name}</strong>
                    </button>
                  </td>
                  <td>
                    <span className="table-club">
                      <ClubBadge club={row.club} small />
                      {row.club?.short || "—"}
                    </span>
                  </td>
                  <td>{row.player.position}</td>
                  <td>{row.player.level}</td>
                  <td>
                    <b>{row.statValue}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
