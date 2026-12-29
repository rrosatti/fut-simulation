import { Settings, Shield, Sliders } from "lucide-react";
import type { GameDifficulty, TransferStrictness } from "../types";

interface SettingsPanelProps {
  difficulty: GameDifficulty;
  transferStrictness: TransferStrictness;
  onDifficultyChange: (difficulty: GameDifficulty) => void;
  onTransferStrictnessChange: (strictness: TransferStrictness) => void;
}

export function SettingsPanel({
  difficulty,
  transferStrictness,
  onDifficultyChange,
  onTransferStrictnessChange,
}: SettingsPanelProps): JSX.Element {
  return (
    <div className="dash-card coaching-stack">
      <div className="card-head">
        <div>
          <p className="eyebrow">CAREER SETTINGS</p>
          <h2>Gameplay & Simulation Rules</h2>
        </div>
        <Sliders size={26} />
      </div>
      <div className="coach-grid">
        <div className="coach-card">
          <Shield size={18} />
          <span>Difficulty</span>
          <select
            value={difficulty}
            onChange={(event) =>
              onDifficultyChange(event.target.value as GameDifficulty)
            }
          >
            <option value="Casual">Casual (-3 Opponent Strength)</option>
            <option value="Normal">Normal (Balanced)</option>
            <option value="Hard">Hard (+3 Opponent Strength)</option>
            <option value="Legendary">Legendary (+6 Opponent Strength)</option>
          </select>
          <small>Affects AI strength and match simulation challenge.</small>
        </div>
        <div className="coach-card">
          <Settings size={18} />
          <span>Transfer Strictness</span>
          <select
            value={transferStrictness}
            onChange={(event) =>
              onTransferStrictnessChange(
                event.target.value as TransferStrictness,
              )
            }
          >
            <option value="Lenient">Lenient (Lower asking prices)</option>
            <option value="Balanced">Balanced (Standard valuations)</option>
            <option value="Strict">Strict (+20% AI asking prices)</option>
          </select>
          <small>
            Affects AI club willingness and counter-offer valuations.
          </small>
        </div>
      </div>
    </div>
  );
}
