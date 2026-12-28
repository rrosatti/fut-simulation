import type { Player } from "../types";
import '../fixtures.css';
import '../squad.css';

interface SquadListProps {
  players: Player[];
}

export function SquadList({ players }: SquadListProps): JSX.Element {
  return (
    <div className="dash-card squad-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">First team · {players.length} players</p>
          <h2>Squad overview</h2>
        </div>
        <span className="competition">PLAYER DATA</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>PLAYER</th>
            <th>POS</th>
            <th>AGE</th>
            <th>LVL</th>
            <th>FIT</th>
            <th>CARDS</th>
            <th>G</th>
            <th>A</th>
            <th>VALUE</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {players.map((player) => (
            <tr key={player.id}>
              <td>
                <strong>{player.name}</strong>
                {player.superstar && (
                  <span className="superstar">SUPERSTAR</span>
                )}
              </td>
              <td>
                <span className="position-pill">{player.position}</span>
              </td>
              <td>{player.age}</td>
              <td>
                <b>{player.level}</b>
              </td>
              <td className={player.condition < 70 ? "injured" : "available"}>{player.condition}%</td>
              <td>{player.yellowCards}Y / {player.redCards}R{player.suspensionWeeks > 0 && ' · Susp.'}</td>
              <td>{player.goals}</td>
              <td>{player.assists}</td>
              <td>£{player.marketValue}m</td>
              <td className={player.injured ? "injured" : "available"}>
                {player.injured ? "Injured" : "Available"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
