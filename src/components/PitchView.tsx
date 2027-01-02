import type { Formation, Player, PlayerPosition } from "../types";
import {
  FORMATION_SLOTS,
  isGoalkeeperOption,
  playerLevelAtPosition,
  resolveStartingSlots,
  type PositionGroup,
} from "../engine/formations";
import "../squad.css";

interface PitchViewProps {
  players: Player[];
  formation: Formation;
  startingXI: string[];
  onPlayerSelect?: (player: Player) => void;
  onAssignSlot?: (position: PlayerPosition, playerId?: string) => void;
}

const LINES: PositionGroup[] = ["ATT", "MID", "DEF", "GK"];

export function PitchView({
  players,
  formation,
  startingXI,
  onPlayerSelect,
  onAssignSlot,
}: PitchViewProps): JSX.Element {
  const assignments = resolveStartingSlots(players, formation, startingXI);
  return (
    <div className="dash-card pitch-view-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">Starting XI · {formation}</p>
          <h2>Matchday pitch</h2>
        </div>
        <span className="position-pill">
          {assignments.filter((assignment) => assignment.player).length}/11 set
        </span>
      </div>
      <div className="pitch-canvas">
        {LINES.map((line) => {
          const lineAssignments = assignments.filter(
            (assignment) => assignment.slot.line === line,
          );
          if (lineAssignments.length === 0) return null;
          return (
            <div
              key={line}
              className={`pitch-line pitch-line-${line.toLowerCase()}`}
            >
              {lineAssignments.map((assignment, index) => {
                const { player, slot } = assignment;
                const shortName = player
                  ? player.name.split(" ").slice(-1)[0]
                  : "Vacant";
                const unavailable = Boolean(
                  player &&
                  (player.injured ||
                    player.suspensionWeeks > 0 ||
                    player.condition < 65),
                );
                const options = players.filter(
                  (candidate) =>
                    candidate.id === player?.id ||
                    (!startingXI.includes(candidate.id) &&
                      !candidate.injured &&
                      candidate.suspensionWeeks === 0 &&
                      (slot.line === "GK"
                        ? isGoalkeeperOption(candidate)
                        : !isGoalkeeperOption(candidate))),
                );
                return (
                  <div
                    key={`${slot.line}-${index}`}
                    className={`pitch-player${player ? "" : " vacant"}${unavailable ? " unavailable" : ""}${player?.superstar ? " star" : ""}`}
                    title={
                      player
                        ? `${player.name} · ${slot.position} · Lvl ${playerLevelAtPosition(player, slot.position)} · Fit ${player.condition}%`
                        : `Vacant ${slot.position} slot`
                    }
                  >
                    <span className="pitch-position">{slot.position}</span>
                    {player && onPlayerSelect ? (
                      <button
                        type="button"
                        className="pitch-player-name"
                        onClick={() => onPlayerSelect(player)}
                      >
                        <strong>{shortName}</strong>
                      </button>
                    ) : (
                      <strong>{shortName}</strong>
                    )}
                    {player && (
                      <small>
                        {playerLevelAtPosition(player, slot.position)} ·{" "}
                        {player.condition}%
                      </small>
                    )}
                    {onAssignSlot && (
                      <select
                        aria-label={`Select ${slot.position}`}
                        value={player?.id || ""}
                        onChange={(event) =>
                          onAssignSlot(
                            slot.position,
                            event.target.value || undefined,
                          )
                        }
                      >
                        <option value="">Vacant</option>
                        {options.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name} ({candidate.position}{" "}
                            {candidate.level})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="pitch-note">
        {FORMATION_SLOTS[formation].map((slot) => slot.position).join(" · ")}
      </p>
    </div>
  );
}
