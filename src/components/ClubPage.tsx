import { X } from "lucide-react";
import { useMemo, useState } from "react";
import type { Club, Fixture, LeagueRow, MatchResult, Player } from "../types";
import { formatMoneyMillions } from "../format";
import { ClubBadge } from "./ClubBadge";
import "../player.css";
import "../club.css";

interface ClubDirectoryProps {
  clubs: Club[];
  players: Player[];
  table: LeagueRow[];
  onSelectClub: (club: Club) => void;
}

type ClubSortKey =
  | "name"
  | "country"
  | "division"
  | "level"
  | "pos"
  | "points"
  | "squad"
  | "stadium";

export function ClubDirectory({
  clubs,
  players,
  table,
  onSelectClub,
}: ClubDirectoryProps): JSX.Element {
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [divisionFilter, setDivisionFilter] = useState("all");
  const [sortKey, setSortKey] = useState<ClubSortKey>("level");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  const countries = [...new Set(clubs.map((c) => c.country))].sort();

  const sortValue = (
    club: Club,
    key: ClubSortKey,
    row?: LeagueRow,
  ): number | string => {
    switch (key) {
      case "name":
        return club.name;
      case "country":
        return club.country;
      case "division":
        return String(club.division);
      case "level":
        return Number(club.level);
      case "pos":
        return row?.pos ?? 999;
      case "points":
        return row?.points ?? -1;
      case "squad":
        return players.filter((p) => p.clubId === club.id).length;
      case "stadium":
        return club.stadium;
    }
  };

  const filtered = useMemo(() => {
    let result = [...clubs];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((c) => c.name.toLowerCase().includes(q));
    }
    if (countryFilter !== "all") {
      result = result.filter((c) => c.country === countryFilter);
    }
    if (divisionFilter !== "all") {
      result = result.filter((c) => String(c.division) === divisionFilter);
    }
    result.sort((a, b) => {
      const rowA = table.find((r) => r.club === a.name);
      const rowB = table.find((r) => r.club === b.name);
      const av = sortValue(a, sortKey, rowA);
      const bv = sortValue(b, sortKey, rowB);
      const dir = sortDir === "asc" ? 1 : -1;
      if (typeof av === "string" || typeof bv === "string") {
        return String(av).localeCompare(String(bv)) * dir;
      }
      return (av - bv) * dir;
    });
    return result;
  }, [
    clubs,
    players,
    table,
    search,
    countryFilter,
    divisionFilter,
    sortKey,
    sortDir,
  ]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  const handleSort = (key: ClubSortKey) => {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
    setPage(0);
  };

  return (
    <div className="dash-card club-directory">
      <div className="card-head">
        <div>
          <p className="eyebrow">
            World football · {filtered.length} of {clubs.length} clubs
          </p>
          <h2>Club directory</h2>
        </div>
      </div>
      <div className="club-directory-filters">
        <input
          type="search"
          placeholder="Search clubs…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <select
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={divisionFilter}
          onChange={(e) => {
            setDivisionFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All divisions</option>
          <option value="1">Division 1</option>
          <option value="2">Division 2</option>
        </select>
        <span className="pagination">
          Page {safePage + 1} / {pageCount}
          <button
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Prev
          </button>
          <button
            disabled={safePage >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          >
            Next
          </button>
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th
              onClick={() => handleSort("name")}
              style={{ cursor: "pointer" }}
            >
              CLUB{sortKey === "name" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("country")}
              style={{ cursor: "pointer" }}
            >
              CTRY
              {sortKey === "country" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("division")}
              style={{ cursor: "pointer" }}
            >
              DIV
              {sortKey === "division" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("level")}
              style={{ cursor: "pointer" }}
            >
              LVL{sortKey === "level" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th onClick={() => handleSort("pos")} style={{ cursor: "pointer" }}>
              POS{sortKey === "pos" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("points")}
              style={{ cursor: "pointer" }}
            >
              PTS{sortKey === "points" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("squad")}
              style={{ cursor: "pointer" }}
            >
              SQUAD
              {sortKey === "squad" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
            <th
              onClick={() => handleSort("stadium")}
              style={{ cursor: "pointer" }}
            >
              STADIUM
              {sortKey === "stadium" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((club) => {
            const row = table.find((item) => item.club === club.name);
            const squad = players.filter((player) => player.clubId === club.id);
            return (
              <tr
                key={club.id}
                className="club-row-button"
                onClick={() => onSelectClub(club)}
              >
                <td>
                  <span className="table-club">
                    <ClubBadge club={club} small />
                    {club.name}
                  </span>
                </td>
                <td>{club.country}</td>
                <td>{club.division}</td>
                <td>{club.level}</td>
                <td>{row ? row.pos : "—"}</td>
                <td>{row ? row.points : "—"}</td>
                <td>{squad.length}</td>
                <td>{club.stadium}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
interface ClubPageProps {
  club: Club;
  players: Player[];
  table: LeagueRow[];
  fixtures: Fixture[];
  matchHistory: MatchResult[];
  clubs: Club[];
  season?: string;
  currentMatchday: number;
  onClose: () => void;
  onPlayerSelect?: (player: Player) => void;
}

export function ClubPage({
  club,
  players,
  table,
  fixtures,
  matchHistory,
  clubs,
  season,
  currentMatchday,
  onClose,
  onPlayerSelect,
}: ClubPageProps): JSX.Element {
  const squad = players
    .filter((player) => player.clubId === club.id)
    .sort((first, second) => second.level - first.level);
  const row = table.find((item) => item.club === club.name);
  const clubName = (clubId?: string): string =>
    clubs.find((item) => item.id === clubId)?.name || "Unknown";
  const recentResults = matchHistory
    .filter(
      (match) => match.homeClubId === club.id || match.awayClubId === club.id,
    )
    .slice(-5)
    .reverse();
  const upcoming = fixtures
    .filter(
      (fixture) =>
        !fixture.played &&
        fixture.matchday >= currentMatchday &&
        (fixture.homeClubId === club.id || fixture.awayClubId === club.id),
    )
    .slice(0, 4);
  const averageLevel = squad.length
    ? Math.round(
        (squad.reduce((total, player) => total + player.level, 0) /
          squad.length) *
          10,
      ) / 10
    : 0;
  return (
    <div className="dash-card club-page">
      <div className="profile-head">
        <div className="club-page-title">
          <ClubBadge club={club} />
          <div>
            <p className="eyebrow">
              CLUB PROFILE · DIVISION {club.division} · {club.country}
            </p>
            <h2>{club.name}</h2>
            <p>
              {club.stadium} · {club.capacity.toLocaleString()} seats · Level{" "}
              {club.level}
            </p>
          </div>
        </div>
        <button onClick={onClose} aria-label="Close club profile">
          <X size={16} />
        </button>
      </div>
      <p className="profile-season">{season || "Current season"} overview</p>
      <div className="profile-grid">
        <div>
          <span>League position</span>
          <strong>{row ? row.pos : "—"}</strong>
        </div>
        <div>
          <span>Points</span>
          <strong>{row ? row.points : "—"}</strong>
        </div>
        <div>
          <span>Record (W-D-L)</span>
          <strong>{row ? `${row.won}-${row.drawn}-${row.lost}` : "—"}</strong>
        </div>
        <div>
          <span>Goal difference</span>
          <strong>{row ? (row.gd > 0 ? `+${row.gd}` : row.gd) : "—"}</strong>
        </div>
        <div>
          <span>Squad size</span>
          <strong>{squad.length}</strong>
        </div>
        <div>
          <span>Average level</span>
          <strong>{averageLevel}</strong>
        </div>
        <div>
          <span>Transfer budget</span>
          <strong>{formatMoneyMillions(club.budget)}</strong>
        </div>
        <div>
          <span>Superstars</span>
          <strong>{squad.filter((player) => player.superstar).length}</strong>
        </div>
      </div>
      <div className="club-page-sections">
        <div>
          <h3>First team</h3>
          <table className="club-page-table">
            <thead>
              <tr>
                <th>PLAYER</th>
                <th>POS</th>
                <th>AGE</th>
                <th>LVL</th>
                <th>G</th>
                <th>A</th>
                <th>VALUE</th>
              </tr>
            </thead>
            <tbody>
              {squad.map((player) => (
                <tr
                  key={player.id}
                  className={onPlayerSelect ? "club-row-button" : ""}
                  onClick={() => onPlayerSelect?.(player)}
                >
                  <td>
                    <strong>{player.name}</strong>
                  </td>
                  <td>{player.position}</td>
                  <td>{player.age}</td>
                  <td>{player.level}</td>
                  <td>
                    {player.position === "GK"
                      ? player.cleanSheets || 0
                      : player.goals}
                  </td>
                  <td>{player.position === "GK" ? "—" : player.assists}</td>
                  <td>£{player.marketValue}m</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="club-page-side">
          <h3>Recent results</h3>
          {recentResults.length === 0 ? (
            <p className="club-empty">No matches played yet.</p>
          ) : (
            <ul className="club-result-list">
              {recentResults.map((match, index) => {
                const homeGoals =
                  match.homeClubId === club.id
                    ? match.homeGoals
                    : match.awayGoals;
                const awayGoals =
                  match.homeClubId === club.id
                    ? match.awayGoals
                    : match.homeGoals;
                const opponent =
                  match.homeClubId === club.id
                    ? clubName(match.awayClubId)
                    : clubName(match.homeClubId);
                const outcome =
                  homeGoals > awayGoals
                    ? "W"
                    : homeGoals < awayGoals
                      ? "L"
                      : "D";
                return (
                  <li key={`${match.homeClub}-${match.awayClub}-${index}`}>
                    <span className={`club-outcome outcome-${outcome}`}>
                      {outcome}
                    </span>
                    <span>
                      {match.homeClubId === club.id ? "vs" : "@"} {opponent}
                    </span>
                    <strong>
                      {homeGoals}–{awayGoals}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
          <h3>Upcoming fixtures</h3>
          {upcoming.length === 0 ? (
            <p className="club-empty">No fixtures remaining.</p>
          ) : (
            <ul className="club-result-list">
              {upcoming.map((fixture) => {
                const home = fixture.homeClubId === club.id;
                return (
                  <li key={fixture.id}>
                    <span>MD {fixture.matchday}</span>
                    <span>
                      {home ? "vs" : "@"}{" "}
                      {clubName(home ? fixture.awayClubId : fixture.homeClubId)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
