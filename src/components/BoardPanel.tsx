import { Target, TrendingUp } from "lucide-react";
import type { BoardObjective, SeasonSummary } from "../types";
import "../board.css";

interface BoardPanelProps {
  confidence: number;
  objectives: BoardObjective[];
  lastSeasonSummary?: SeasonSummary;
}

export function BoardPanel({
  confidence,
  objectives,
}: BoardPanelProps): JSX.Element {
  return (
    <div className="dash-card board-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">BOARDROOM</p>
          <h2>Club objectives</h2>
        </div>
        <div className="board-confidence">
          <TrendingUp size={15} />
          <strong>{confidence}%</strong>
          <small>confidence</small>
        </div>
      </div>
      <div className="objective-list">
        {objectives.map((objective) => {
          const progress =
            objective.id === "league-position"
              ? objective.completed
                ? 100
                : Math.min(
                    99,
                    Math.max(
                      0,
                      Math.round(
                        (1 - objective.current / objective.target) * 100,
                      ),
                    ),
                  )
              : Math.min(
                  100,
                  Math.round((objective.current / objective.target) * 100),
                );
          return (
            <div className="objective-row" key={objective.id}>
              <div className="objective-icon">
                <Target size={15} />
              </div>
              <div className="objective-copy">
                <strong>{objective.title}</strong>
                <small>{objective.description}</small>
                <div className="objective-bar">
                  <span style={{ width: `${progress}%` }} />
                </div>
              </div>
              <div
                className={`objective-value ${objective.completed ? "complete" : ""}`}
              >
                {objective.completed
                  ? "Done"
                  : `${objective.current}/${objective.target}`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
