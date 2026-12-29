import type { Formation, Player } from "../types";
import { FORMATION_REQUIREMENTS, POSITION_GROUPS_ORDER, countXIByGroup } from "../engine/formations";
import '../fixtures.css';
import '../squad.css';

interface SquadListProps {
  players: Player[];
  onRenew: (player: Player) => void;
  startingXI: string[];
  onToggleStarter: (player: Player) => void;
  formation: Formation;
  onFormationChange: (formation: Formation) => void;
  onPlayerSelect: (player: Player) => void;
}

export function SquadList({ players, onRenew, startingXI, onToggleStarter, formation, onFormationChange, onPlayerSelect }: SquadListProps): JSX.Element {
  const requirement = FORMATION_REQUIREMENTS[formation];
  const selectedCounts = countXIByGroup(players, startingXI);
  return (
    <div className="dash-card squad-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">First team · {players.length} players</p>
          <h2>Squad overview</h2>
        </div>
        <label className="formation-control">Formation <select value={formation} onChange={(event) => onFormationChange(event.target.value as Formation)}><option>4-3-3</option><option>4-4-2</option><option>3-5-2</option><option>4-2-3-1</option></select></label>
      </div>
      <p className="formation-slots">{POSITION_GROUPS_ORDER.map((group) => `${group} ${selectedCounts[group]}/${requirement[group]}`).join(' · ')}</p>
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
            <th>CONTRACT</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {players.map((player) => (
            <tr key={player.id}>
              <td>
                <button className="player-name-button" onClick={() => onPlayerSelect(player)}><strong>{player.name}</strong></button>
                {player.superstar && (
                  <span className="superstar">SUPERSTAR</span>
                )}
              </td>
              <td><button className={`starter-button ${startingXI.includes(player.id) ? 'selected' : ''}`} onClick={() => onToggleStarter(player)}>{startingXI.includes(player.id) ? 'Starter' : 'Bench'}</button></td>
              <td>
                <span className="position-pill">{player.position}</span>
              </td>
              <td>{player.age}</td>
              <td>
                <b>{player.level}</b>
              </td>
              <td className={player.condition < 70 ? "injured" : "available"}>{player.condition}%</td>
              <td className={player.morale < 50 ? "injured" : player.morale >= 80 ? "available" : "morale-neutral"}>{player.morale}%</td>
              <td>{player.yellowCards}Y / {player.redCards}R{player.suspensionWeeks > 0 && ' · Susp.'}</td>
              <td>{player.goals}</td>
              <td>{player.assists}</td>
              <td>£{player.marketValue}m</td>
              <td>
                <span className={player.contractYearsRemaining <= 1 ? "contract-warning" : "contract-ok"}>
                  {player.contractYearsRemaining} yr{player.contractYearsRemaining === 1 ? "" : "s"}
                </span>
                {player.contractYearsRemaining <= 1 && <button className="renew-button" onClick={() => onRenew(player)}>Renew</button>}
              </td>
              <td className={player.injured ? "injured" : player.contractYearsRemaining === 0 ? "injured" : "available"}>
                {player.injured ? "Injured" : player.contractYearsRemaining === 0 ? "Contract expired" : "Available"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
