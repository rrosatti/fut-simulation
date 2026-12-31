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

const CLUB_PAGE_SIZE = 20;
const PLAYER_PAGE_SIZE = 10;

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
  const [clubSearch, setClubSearch] = useState("");
  const [clubPage, setClubPage] = useState(0);
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerPage, setPlayerPage] = useState(0);

  const clubRankings = computeClubRankings(clubs, leagueTable, trophyHistory);
  const playerRankings = computePlayerRankings(players, clubs, metric);

  const filteredClubRows = clubSearch
    ? clubRankings.filter((row) =>
        row.club.name.toLowerCase().includes(clubSearch.toLowerCase()),
      )
    : clubRankings;
  const clubPageCount = Math.max(
    1,
    Math.ceil(filteredClubRows.length / CLUB_PAGE_SIZE),
  );
  const safeClubPage = Math.min(clubPage, clubPageCount - 1);
  const visibleClubRows = filteredClubRows.slice(
    safeClubPage * CLUB_PAGE_SIZE,
    safeClubPage * CLUB_PAGE_SIZE + CLUB_PAGE_SIZE,
  );

  const filteredPlayerRows = playerSearch
    ? playerRankings.filter((row) =>
        row.player.name.toLowerCase().includes(playerSearch.toLowerCase()),
      )
    : playerRankings;
  const playerPageCount = Math.max(
    1,
    Math.ceil(filteredPlayerRows.length / PLAYER_PAGE_SIZE),
  );
  const safePlayerPage = Math.min(playerPage, playerPageCount - 1);
  const visiblePlayerRows = filteredPlayerRows.slice(
    safePlayerPage * PLAYER_PAGE_SIZE,
    safePlayerPage * PLAYER_PAGE_SIZE + PLAYER_PAGE_SIZE,
  );

  return (
    <div className="dash-card awards-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">WORLD STANDINGS</p>
          <h2>Rankings & Leaderboards</h2>
        </div>
        <Trophy size={28} />
      </div>

      <div className="rankings-stack">
        <div className="dash-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Clubs</p>
              <h2>Power rankings</h2>
            </div>
            <div className="offer-actions">
              <input
                type="search"
                placeholder="Search clubs…"
                value={clubSearch}
                onChange={(event) => {
                  setClubSearch(event.target.value);
                  setClubPage(0);
                }}
              />
              <span className="competition">
                {safeClubPage + 1} / {clubPageCount}
              </span>
              <button
                disabled={safeClubPage === 0}
                onClick={() => setClubPage((page) => Math.max(0, page - 1))}
              >
                Prev
              </button>
              <button
                disabled={safeClubPage >= clubPageCount - 1}
                onClick={() =>
                  setClubPage((page) => Math.min(clubPageCount - 1, page + 1))
                }
              >
                Next
              </button>
            </div>
          </div>
          <table className="rankings-table">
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
              {visibleClubRows.map((row) => (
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

        <div className="dash-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Players</p>
              <h2>Individual leaderboards · all seasons</h2>
            </div>
            <div className="offer-actions">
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
              <input
                type="search"
                placeholder="Search players…"
                value={playerSearch}
                onChange={(event) => {
                  setPlayerSearch(event.target.value);
                  setPlayerPage(0);
                }}
              />
              <span className="competition">
                {safePlayerPage + 1} / {playerPageCount}
              </span>
              <button
                disabled={safePlayerPage === 0}
                onClick={() => setPlayerPage((page) => Math.max(0, page - 1))}
              >
                Prev
              </button>
              <button
                disabled={safePlayerPage >= playerPageCount - 1}
                onClick={() =>
                  setPlayerPage((page) =>
                    Math.min(playerPageCount - 1, page + 1),
                  )
                }
              >
                Next
              </button>
            </div>
          </div>
          <table className="rankings-table">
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
              {visiblePlayerRows.map((row) => (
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
