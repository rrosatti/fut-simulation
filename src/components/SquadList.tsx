import type { Formation, Player } from "../types";
import { useMemo, useState } from "react";
import {
  FORMATION_SLOTS,
  isVersatile,
  playerLevelAtPosition,
  resolveStartingSlots,
} from "../engine/formations";
import "../fixtures.css";
import "../squad.css";
import { playerCareerTotals } from "../engine/playerStats";
import { MAX_SQUAD_SIZE } from "../engine/transfers";

type SortKey =
  | "name"
  | "age"
  | "level"
  | "condition"
  | "morale"
  | "goals"
  | "assists"
  | "marketValue"
  | "contract";

interface SquadListProps {
  players: Player[];
  onRenew: (player: Player) => void;
  startingXI: string[];
  onToggleStarter: (player: Player) => void;
  formation: Formation;
  onFormationChange: (formation: Formation) => void;
  onPlayerSelect: (player: Player) => void;
  onSuggestXI?: () => void;
  onSetTransferListing?: (player: Player, listing: "sale" | "loan") => void;
  onRelease?: (player: Player) => void;
}

export function SquadList({
  players,
  onRenew,
  startingXI,
  onToggleStarter,
  formation,
  onFormationChange,
  onPlayerSelect,
  onSuggestXI,
  onSetTransferListing,
  onRelease,
}: SquadListProps): JSX.Element {
  const assignments = resolveStartingSlots(players, formation, startingXI);
  const assignedPositions = new Map(
    assignments
      .map((assignment) =>
        assignment.player
          ? ([assignment.player.id, assignment.slot.position] as const)
          : undefined,
      )
      .filter((entry): entry is readonly [string, Player["position"]] =>
        Boolean(entry),
      ),
  );
  const [sortKey, setSortKey] = useState<SortKey>("level");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [search, setSearch] = useState("");
  const [posFilter, setPosFilter] = useState<string>("all");

  const sortValue = (p: Player, key: SortKey) => {
    const aPos = assignedPositions.get(p.id);
    const effLevel = aPos ? playerLevelAtPosition(p, aPos) : p.level;
    switch (key) {
      case "name":
        return p.name;
      case "age":
        return p.age;
      case "level":
        return effLevel;
      case "condition":
        return p.condition;
      case "morale":
        return p.morale;
      case "goals":
        return p.goals;
      case "assists":
        return p.assists;
      case "marketValue":
        return p.marketValue;
      case "contract":
        return p.contractYearsRemaining;
    }
  };

  const cardStatus = (player: Player): string => {
    if (player.suspensionWeeks > 0)
      return `Suspended ${player.suspensionWeeks}w`;
    if (player.redCards > 0)
      return `${player.redCards} red card${player.redCards === 1 ? "" : "s"}`;
    if (player.yellowCards > 0)
      return `${player.yellowCards} yellow card${player.yellowCards === 1 ? "" : "s"} · ${5 - (player.yellowCards % 5)} to ban`;
    return "No cards";
  };

  const filtered = useMemo(() => {
    let result = [...players];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(q));
    }
    if (posFilter !== "all") {
      result = result.filter(
        (p) => (assignedPositions.get(p.id) || p.position) === posFilter,
      );
    }
    result.sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      const dir = sortDir === "asc" ? 1 : -1;
      if (typeof av === "string" || typeof bv === "string") {
        if (typeof av === "string" && typeof bv === "string")
          return av.localeCompare(bv) * dir;
        return 0;
      }
      return ((av as number) - (bv as number)) * dir;
    });
    return result;
  }, [players, assignedPositions, search, posFilter, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  };
  return (
    <div className="dash-card squad-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">
            First team · {players.length} / {MAX_SQUAD_SIZE} players
          </p>
          <h2>Squad overview</h2>
        </div>
        <div className="squad-head-actions">
          {onSuggestXI && (
            <button className="advance-button" onClick={onSuggestXI}>
              Suggest best XI
            </button>
          )}
          <label className="formation-control">
            Formation{" "}
            <select
              value={formation}
              onChange={(event) =>
                onFormationChange(event.target.value as Formation)
              }
            >
              <option>4-3-3</option>
              <option>4-4-2</option>
              <option>3-5-2</option>
              <option>4-2-3-1</option>
            </select>
          </label>
          <input
            type="search"
            placeholder="Search players…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="squad-search"
          />
          <label className="formation-control">
            Position{" "}
            <select
              value={posFilter}
              onChange={(event) => setPosFilter(event.target.value)}
            >
              <option value="all">All</option>
              <option>GK</option>
              <option>LB</option>
              <option>RB</option>
              <option>CB</option>
              <option>DM</option>
              <option>MD</option>
              <option>WG</option>
              <option>FW</option>
            </select>
          </label>
        </div>
      </div>
      <p className="formation-slots">
        {FORMATION_SLOTS[formation].map((slot) => slot.position).join(" · ")}
      </p>
      <div className="squad-table-scroll">
        <table>
          <thead>
            <tr>
              <th
                onClick={() => handleSort("name")}
                style={{ cursor: "pointer" }}
              >
                PLAYER
                {sortKey === "name" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th>XI</th>
              <th>POS</th>
              <th
                onClick={() => handleSort("age")}
                style={{ cursor: "pointer" }}
              >
                AGE{sortKey === "age" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th
                onClick={() => handleSort("level")}
                style={{ cursor: "pointer" }}
              >
                LVL
                {sortKey === "level" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th
                onClick={() => handleSort("condition")}
                style={{ cursor: "pointer" }}
              >
                FIT
                {sortKey === "condition"
                  ? sortDir === "asc"
                    ? " ▲"
                    : " ▼"
                  : ""}
              </th>
              <th
                onClick={() => handleSort("morale")}
                style={{ cursor: "pointer" }}
              >
                MORALE
                {sortKey === "morale" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th>CARDS</th>
              <th
                onClick={() => handleSort("goals")}
                style={{ cursor: "pointer" }}
              >
                G{sortKey === "goals" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th
                onClick={() => handleSort("assists")}
                style={{ cursor: "pointer" }}
              >
                A
                {sortKey === "assists" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
              </th>
              <th
                onClick={() => handleSort("marketValue")}
                style={{ cursor: "pointer" }}
              >
                VALUE
                {sortKey === "marketValue"
                  ? sortDir === "asc"
                    ? " ▲"
                    : " ▼"
                  : ""}
              </th>
              <th>LIST</th>
              <th
                onClick={() => handleSort("contract")}
                style={{ cursor: "pointer" }}
              >
                CONTRACT
                {sortKey === "contract"
                  ? sortDir === "asc"
                    ? " ▲"
                    : " ▼"
                  : ""}
              </th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((player) => {
              const assignedPosition = assignedPositions.get(player.id);
              const effectiveLevel = assignedPosition
                ? playerLevelAtPosition(player, assignedPosition)
                : player.level;
              return (
                <tr key={player.id}>
                  <td>
                    <button
                      className="player-name-button"
                      onClick={() => onPlayerSelect(player)}
                    >
                      <strong>{player.name}</strong>
                    </button>
                    <div className="badges-container">
                      {player.superstar && (
                        <span className="superstar">SUPERSTAR</span>
                      )}
                      {isVersatile(player) && (
                        <span className="coringa-badge">CORINGA</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <button
                      className={`starter-button ${startingXI.includes(player.id) ? "selected" : ""}`}
                      onClick={() => onToggleStarter(player)}
                    >
                      {startingXI.includes(player.id) ? "Starter" : "Bench"}
                    </button>
                  </td>
                  <td>
                    <span className="position-pill">
                      {assignedPosition || player.position}
                    </span>
                    {assignedPosition &&
                      assignedPosition !== player.position && (
                        <small className="natural-position">
                          Natural {player.position}
                        </small>
                      )}
                  </td>
                  <td>{player.age}</td>
                  <td>
                    <b>{effectiveLevel}</b>
                  </td>
                  <td
                    className={player.condition < 70 ? "injured" : "available"}
                  >
                    {player.condition}%
                  </td>
                  <td
                    className={
                      player.morale < 50
                        ? "injured"
                        : player.morale >= 80
                          ? "available"
                          : "morale-neutral"
                    }
                  >
                    {player.morale}%
                  </td>
                  <td
                    className={
                      player.suspensionWeeks > 0
                        ? "injured"
                        : player.redCards > 0 || player.yellowCards > 0
                          ? "morale-neutral"
                          : ""
                    }
                  >
                    {player.yellowCards}Y / {player.redCards}R ·{" "}
                    {cardStatus(player)}
                  </td>
                  <td>
                    {player.position === "GK"
                      ? `${player.cleanSheets} (${playerCareerTotals(player).cleanSheets} CS)`
                      : `${player.goals} (${playerCareerTotals(player).goals})`}
                  </td>
                  <td>
                    {player.position === "GK"
                      ? `${player.goalsConceded} (${playerCareerTotals(player).goalsConceded} GC)`
                      : `${player.assists} (${playerCareerTotals(player).assists})`}
                  </td>
                  <td>£{player.marketValue}m</td>
                  <td>
                    {onSetTransferListing && (
                      <div className="listing-actions">
                        <button
                          className={
                            player.transferListing === "sale" ? "primary" : ""
                          }
                          onClick={() => onSetTransferListing(player, "sale")}
                        >
                          Sale
                        </button>
                        <button
                          className={
                            player.transferListing === "loan" ? "primary" : ""
                          }
                          onClick={() => onSetTransferListing(player, "loan")}
                        >
                          Loan
                        </button>
                        {onRelease && (
                          <button
                            className="release-button"
                            onClick={() => onRelease(player)}
                          >
                            Release
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={
                        player.contractYearsRemaining <= 1
                          ? "contract-warning"
                          : "contract-ok"
                      }
                    >
                      {player.contractYearsRemaining} yr
                      {player.contractYearsRemaining === 1 ? "" : "s"}
                    </span>
                    {player.contractYearsRemaining <= 1 && (
                      <button
                        className="renew-button"
                        onClick={() => onRenew(player)}
                      >
                        Renew
                      </button>
                    )}
                  </td>
                  <td
                    className={
                      player.injured || player.suspensionWeeks > 0
                        ? "injured"
                        : player.contractYearsRemaining === 0
                          ? "injured"
                          : "available"
                    }
                  >
                    {player.injured
                      ? "Injured"
                      : player.suspensionWeeks > 0
                        ? `Suspended (${player.suspensionWeeks}w)`
                        : player.contractYearsRemaining === 0
                          ? "Contract expired"
                          : "Available"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
