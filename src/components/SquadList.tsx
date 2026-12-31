import type { Formation, Player } from "../types";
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

interface SquadListProps {
  players: Player[];
  onRenew: (player: Player) => void;
  startingXI: string[];
  onToggleStarter: (player: Player) => void;
  formation: Formation;
  onFormationChange: (formation: Formation) => void;
  onPlayerSelect: (player: Player) => void;
  onSuggestXI?: () => void;
  onSetTransferListing?: (
    player: Player,
    listing: "sale" | "loan",
  ) => void;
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
  const cardStatus = (player: Player): string => {
    if (player.suspensionWeeks > 0)
      return `Suspended ${player.suspensionWeeks}w`;
    if (player.redCards > 0)
      return `${player.redCards} red card${player.redCards === 1 ? "" : "s"}`;
    if (player.yellowCards > 0)
      return `${player.yellowCards} yellow card${player.yellowCards === 1 ? "" : "s"} · ${5 - (player.yellowCards % 5)} to ban`;
    return "No cards";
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
        </div>
      </div>
      <p className="formation-slots">
        {FORMATION_SLOTS[formation].map((slot) => slot.position).join(" · ")}
      </p>
      <div className="squad-table-scroll">
      <table>
        <thead>
          <tr>
            <th>PLAYER</th>
            <th>XI</th>
            <th>POS</th>
            <th>AGE</th>
            <th>LVL</th>
            <th>FIT</th>
            <th>MORALE</th>
            <th>CARDS</th>
            <th>G</th>
            <th>A</th>
            <th>VALUE</th>
            <th>LIST</th>
            <th>CONTRACT</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {players.map((player) => {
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
                  {player.superstar && (
                    <span className="superstar">SUPERSTAR</span>
                  )}
                  {isVersatile(player) && (
                    <span className="coringa-badge">CORINGA</span>
                  )}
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
                  {assignedPosition && assignedPosition !== player.position && (
                    <small className="natural-position">
                      Natural {player.position}
                    </small>
                  )}
                </td>
                <td>{player.age}</td>
                <td>
                  <b>{effectiveLevel}</b>
                </td>
                <td className={player.condition < 70 ? "injured" : "available"}>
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
                <td>{player.position === 'GK' ? `${player.cleanSheets} (${playerCareerTotals(player).cleanSheets} CS)` : `${player.goals} (${playerCareerTotals(player).goals})`}</td>
                <td>{player.position === 'GK' ? `${player.goalsConceded} (${playerCareerTotals(player).goalsConceded} GC)` : `${player.assists} (${playerCareerTotals(player).assists})`}</td>
                <td>£{player.marketValue}m</td>
                <td>
                  {onSetTransferListing && (
                    <div className="listing-actions">
                      <button
                        className={player.transferListing === "sale" ? "primary" : ""}
                        onClick={() => onSetTransferListing(player, "sale")}
                      >
                        Sale
                      </button>
                      <button
                        className={player.transferListing === "loan" ? "primary" : ""}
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
