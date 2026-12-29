import { useState } from "react";
import type {
  Club,
  Player,
  TransferOffer,
  TransferOfferStatus,
} from "../types";
import "../transfer.css";

interface TransferInboxProps {
  offers: TransferOffer[];
  players: Player[];
  clubs: Club[];
  windowOpen: boolean;
  onRespond: (
    offer: TransferOffer,
    status: TransferOfferStatus,
    counterAmount?: number,
  ) => void;
}

export function TransferInbox({
  offers,
  players,
  clubs,
  windowOpen,
  onRespond,
}: TransferInboxProps): JSX.Element {
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const ordered = [...offers].sort((first, second) => {
    const activeFirst =
      Number(second.status === "pending" || second.status === "countered") -
      Number(first.status === "pending" || first.status === "countered");
    return activeFirst || second.createdAt.localeCompare(first.createdAt);
  });
  if (ordered.length === 0)
    return (
      <div className="dash-card transfer-inbox empty-inbox">
        <p className="eyebrow">NEGOTIATION LOG</p>
        <h2>No active offers</h2>
        <p>Approach a player to start a negotiation.</p>
      </div>
    );

  return (
    <div className="dash-card transfer-inbox">
      <div className="card-head">
        <div>
          <p className="eyebrow">NEGOTIATION LOG</p>
          <h2>Transfer proposals</h2>
        </div>
        <span className="competition">{ordered.length} TOTAL</span>
      </div>
      {ordered.map((offer) => {
        const player = players.find((item) => item.id === offer.playerId);
        const counterpart = clubs.find(
          (item) =>
            item.id ===
            (offer.direction === "incoming"
              ? offer.fromClubId
              : offer.toClubId),
        );
        const incoming = offer.direction === "incoming";
        const countered =
          offer.status === "countered" && offer.counterAmount != null;
        const fee = countered ? offer.counterAmount! : offer.amount;
        const feeLabel =
          incoming && countered
            ? "Your asking price"
            : !incoming && countered
              ? "Club counter-offer"
              : offer.type === "loan"
                ? "Loan fee"
                : "Fee";
        const kind =
          offer.type === "loan"
            ? `Loan · ${offer.durationMonths || 6} months`
            : "Permanent transfer";
        const canAccept =
          windowOpen &&
          ((incoming && offer.status === "pending") ||
            (!incoming && countered));
        const canCounter =
          windowOpen &&
          ((incoming && offer.status === "pending") ||
            (!incoming && countered));
        const draft =
          draftAmounts[offer.id] ?? String(Math.round(fee * 1.15 * 10) / 10);
        return (
          <div className="offer-row" key={offer.id}>
            <div>
              <strong>
                {incoming ? "Incoming: " : "Outgoing: "}
                {player?.name || "Unknown player"}
              </strong>
              <small>
                {kind} · {counterpart?.name || "Unknown club"} · {feeLabel} £
                {fee}m
                {offer.status === "countered" && incoming
                  ? " · awaiting reply"
                  : ""}
              </small>
            </div>
            <span className={`offer-status ${offer.status}`}>
              {offer.status}
            </span>
            {offer.status === "pending" || countered ? (
              <div className="offer-actions">
                {canAccept && (
                  <button onClick={() => onRespond(offer, "accepted")}>
                    Accept £{fee}m
                  </button>
                )}
                {canCounter && (
                  <>
                    <input
                      aria-label={`Counter-offer for ${player?.name || "player"}`}
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={draft}
                      onChange={(event) =>
                        setDraftAmounts({
                          ...draftAmounts,
                          [offer.id]: event.target.value,
                        })
                      }
                    />
                    <button
                      onClick={() =>
                        onRespond(offer, "countered", Number(draft))
                      }
                    >
                      Counter
                    </button>
                  </>
                )}
                <button onClick={() => onRespond(offer, "rejected")}>
                  {incoming ? "Reject" : "Decline"}
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
