import { ArrowRight, Handshake, Send } from "lucide-react";
import type { Club, Player, TransferOffer } from "../types";
import { isActiveOffer } from "../engine/transfers";
import { ClubBadge } from "./ClubBadge";
import "../transfer.css";

interface TransferMarketProps {
  players: Player[];
  clubs: Club[];
  currentClubId: string;
  offers: TransferOffer[];
  windowOpen: boolean;
  onApproach: (player: Player) => void;
  onLoan: (player: Player) => void;
}

export function TransferMarket({
  players,
  clubs,
  currentClubId,
  offers,
  windowOpen,
  onApproach,
  onLoan,
}: TransferMarketProps): JSX.Element {
  const targets = players
    .filter((player) => player.clubId !== currentClubId)
    .slice(0, 8);
  return (
    <div className="dash-card transfer-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">Summer window · 14 days remaining</p>
          <h2>Transfer market</h2>
        </div>
        <span className="competition">
          {windowOpen ? "WINDOW OPEN" : "WINDOW CLOSED"}
        </span>
      </div>
      <div className="transfer-list">
        {targets.map((player) => {
          const club = clubs.find((item) => item.id === player.clubId);
          const offer = offers.find(
            (item) => item.playerId === player.id && isActiveOffer(item),
          );
          return (
            <div className="transfer-row" key={player.id}>
              <div className="transfer-player">
                <strong>{player.name}</strong>
                <span>
                  {player.position} · Level {player.level}{" "}
                  {player.superstar && "· Superstar"}
                </span>
                <span>
                  {player.position === "GK"
                    ? `${player.appearances} apps · ${player.cleanSheets || 0} clean sheets`
                    : `${player.appearances} apps · ${player.goals}G · ${player.assists}A`}
                </span>
              </div>
              <div className="transfer-club">
                <ClubBadge club={club} small />
                <span>{club?.short}</span>
              </div>
              <span className="transfer-age">{player.age} yrs</span>
              <strong className="transfer-value">£{player.marketValue}m</strong>
              <button
                className="approach-button"
                disabled={Boolean(offer) || !windowOpen}
                onClick={() => onApproach(player)}
              >
                <Send size={14} />
                {!windowOpen ? "Closed" : offer ? "Offer sent" : "Approach"}
              </button>
              <button
                className="loan-button"
                disabled={Boolean(offer) || !windowOpen}
                onClick={() => onLoan(player)}
              >
                <Handshake size={14} />
                {!windowOpen ? "Closed" : offer ? "Pending" : "Loan"}
              </button>
              <ArrowRight size={15} className="transfer-arrow" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
