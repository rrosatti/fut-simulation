import { ArrowUpRight, Sparkles } from "lucide-react";
import type { YouthPlayer } from "../types";
import "../youth.css";

interface YouthPanelProps {
  players: YouthPlayer[];
  onPromote: (player: YouthPlayer) => void;
}

export function YouthPanel({
  players,
  onPromote,
}: YouthPanelProps): JSX.Element {
  return (
    <div className="dash-card youth-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">ACADEMY · {players.length} PROSPECTS</p>
          <h2>Youth development</h2>
        </div>
        <Sparkles size={18} className="youth-icon" />
      </div>
      {players.length === 0 ? (
        <p className="youth-empty">
          Your academy is empty. New prospects will arrive next season.
        </p>
      ) : (
        <div className="youth-list">
          {players.map((player) => (
            <div className="youth-row" key={player.id}>
              <div>
                <strong>{player.name}</strong>
                <small>
                  {player.position} · Age {player.age} · Level {player.level}
                </small>
              </div>
              <span>Potential {player.potential}</span>
              <button onClick={() => onPromote(player)}>
                Promote <ArrowUpRight size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
