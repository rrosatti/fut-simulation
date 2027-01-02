import { advertisingEntries, sponsorOffers } from "../engine/finance";
import {
  CircleDollarSign,
  History,
  Landmark,
  Megaphone,
  Ticket,
  TrendingUp,
} from "lucide-react";
import type {
  BoardObjective,
  Club,
  ClubEconomy,
  Coach,
  FinanceTransaction,
  FinancialLoan,
  Player,
  Scout,
  SeasonSummary,
} from "../types";
import { formatMoneyMillions } from "../format";
import { BoardPanel } from "./BoardPanel";
import "../finance.css";

interface FinancePanelProps {
  club: Club;
  season?: string;
  remainingMatches: number;
  onSignSponsor: (offer: ReturnType<typeof sponsorOffers>[number]) => void;
  players: Player[];
  coach: Coach;
  scouts: Scout[];
  economy: ClubEconomy;
  boardConfidence: number;
  boardObjectives: BoardObjective[];
  lastSeasonSummary?: SeasonSummary;
  transactions?: FinanceTransaction[];
  onTicketPriceChange: (price: number) => void;
  onUpgradeStadium: () => void;
  onRequestLoan?: (
    amount: number,
    termWeeks: number,
    interestRatePercent: number,
  ) => void;
  onRepayLoan?: (loanId: string, amount: number) => void;
}

export function FinancePanel({
  club,
  season,
  onSignSponsor,
  remainingMatches,
  players,
  coach,
  scouts,
  economy,
  boardConfidence,
  boardObjectives,
  lastSeasonSummary,
  transactions = [],
  onTicketPriceChange,
  onUpgradeStadium,
  onRequestLoan,
  onRepayLoan,
}: FinancePanelProps): JSX.Element {
  const playerWages = players.reduce(
    (total, player) => total + player.salary,
    0,
  );
  const coachWages = coach.salary;
  const scoutWages = scouts.reduce((total, scout) => total + scout.salary, 0);
  const weeklyWages = (playerWages + coachWages + scoutWages) / 52;
  const attendance = Math.round(economy.stadiumCapacity * 0.78);
  const ticketRevenue = (attendance * economy.ticketPrice) / 1000000;
  const upgradeCost = (economy.stadiumCapacity * 0.15) / 1000;
  const advertisingIncome = advertisingEntries(economy).reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );
  const projectedBalance =
    economy.budget +
    ticketRevenue * remainingMatches +
    advertisingIncome * remainingMatches -
    weeklyWages * remainingMatches;
  const transactionHistory = [...transactions].reverse().slice(0, 20);

  return (
    <div className="finance-stack">
      <div className="finance-hero">
        <div>
          <p className="eyebrow">Club finances · {club.name}</p>
          <h2>Financial overview</h2>
          <p>Keep the club healthy while building a team that can compete.</p>
        </div>
        <div className="finance-balance">
          <small>AVAILABLE BUDGET</small>
          <strong>{formatMoneyMillions(economy.budget)}</strong>
        </div>
      </div>
      <div className="finance-grid">
        <div className="finance-card">
          <CircleDollarSign size={18} />
          <span>Weekly wage bill</span>
          <strong>{formatMoneyMillions(weeklyWages)}</strong>
          <small>
            Players {formatMoneyMillions(playerWages / 52)} · Coach{" "}
            {formatMoneyMillions(coachWages / 52)} · Scouts{" "}
            {formatMoneyMillions(scoutWages / 52)}
          </small>
        </div>
        <div className="finance-card">
          <Ticket size={18} />
          <span>Ticket price</span>
          <strong>£{economy.ticketPrice}</strong>
          <input
            className="ticket-range"
            type="range"
            min={10}
            max={100}
            step={1}
            value={economy.ticketPrice}
            onChange={(event) =>
              onTicketPriceChange(Number(event.target.value))
            }
          />
          <small>
            {attendance.toLocaleString()} projected attendance ·{" "}
            {formatMoneyMillions(ticketRevenue)} per match
          </small>
        </div>
        <div className="finance-card">
          <Megaphone size={18} />
          <span>Advertising income</span>
          <strong>{formatMoneyMillions(advertisingIncome)}</strong>
          <small>Per league matchday, including signed contracts</small>
        </div>
        <div className="finance-card">
          <Landmark size={18} />
          <span>Stadium capacity</span>
          <strong>{economy.stadiumCapacity.toLocaleString()}</strong>
          <small>{club.stadium}</small>
        </div>
        <div className="finance-card">
          <TrendingUp size={18} />
          <span>Next upgrade</span>
          <strong>{formatMoneyMillions(upgradeCost)}</strong>
          <button className="upgrade-button" onClick={onUpgradeStadium}>
            Increase capacity
          </button>
          <small>+15% capacity estimate</small>
        </div>
      </div>
      <section className="dash-card finance-breakdown">
        <div className="card-head">
          <div>
            <p className="eyebrow">Sponsorships · expire at season end</p>
            <h2>Advertising contracts</h2>
          </div>
        </div>
        <div className="finance-grid finance-sponsorship-grid">
          {sponsorOffers(club.level, season).map((offer) => {
            const active = economy.sponsors?.find(
              (contract) => contract.placement === offer.placement,
            );
            const contract = active ?? offer;
            return (
              <div className="finance-card" key={offer.placement}>
                <span>
                  {contract.placement}
                  {contract.tier ? ` · ${contract.tier}` : ""}
                </span>
                <strong>{contract.company}</strong>
                <small>
                  {formatMoneyMillions(contract.payment)} per league matchday
                </small>
                <small>
                  {formatMoneyMillions(contract.payment * remainingMatches)}{" "}
                  remaining this season
                </small>
                {active ? (
                  <b>Signed</b>
                ) : remainingMatches > 0 ? (
                  <button
                    className="upgrade-button"
                    onClick={() => onSignSponsor(offer)}
                  >
                    Sign {offer.company}
                  </button>
                ) : (
                  <small>Offers reopen next season</small>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <div className="dash-card finance-breakdown">
        <div className="card-head">
          <div>
            <p className="eyebrow">
              League forecast · {remainingMatches} matches remaining
            </p>
            <h2>Income and costs</h2>
          </div>
          <span className="competition">ESTIMATE</span>
        </div>
        <div className="finance-lines">
          <div>
            <span>Matchday ticket income</span>
            <b className="positive">
              +{formatMoneyMillions(ticketRevenue * remainingMatches)}
            </b>
          </div>
          <div>
            <span>Advertising income</span>
            <b className="positive">
              +{formatMoneyMillions(advertisingIncome * remainingMatches)}
            </b>
          </div>
          <div>
            <span>Player, coach, and scout wages</span>
            <b className="negative">
              -{formatMoneyMillions(weeklyWages * remainingMatches)}
            </b>
          </div>
          <div>
            <span>Projected operating balance</span>
            <b>{formatMoneyMillions(projectedBalance)}</b>
          </div>
        </div>
      </div>
      <div className="dash-card finance-breakdown">
        <div className="card-head">
          <div>
            <p className="eyebrow">Audit trail</p>
            <h2>Transaction history</h2>
          </div>
          <span className="competition">LATEST 20</span>
        </div>
        {transactionHistory.length ? (
          <div className="transaction-list">
            {transactionHistory.map((transaction) => (
              <div className="transaction-item" key={transaction.id}>
                <div>
                  <strong>{transaction.description}</strong>
                  <small>
                    {transaction.date} · {transaction.season}
                  </small>
                </div>
                <div>
                  <b
                    className={
                      transaction.amount >= 0 ? "positive" : "negative"
                    }
                  >
                    {transaction.amount >= 0 ? "+" : ""}
                    {formatMoneyMillions(transaction.amount)}
                  </b>
                  <small>
                    Balance {formatMoneyMillions(transaction.balanceAfter)}
                  </small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-transactions">
            <History size={18} /> No transactions recorded yet.
          </p>
        )}
      </div>
      <div className="dash-card finance-loan">
        <div className="card-head">
          <div>
            <p className="eyebrow">Loans · repayments</p>
            <h2>Request & repay loans</h2>
          </div>
        </div>
        <div className="loan-list">
          {economy.loans.map((loan) => (
            <div className="loan-item" key={loan.id}>
              <div>
                <strong>Loan of £{loan.amount}m</strong>
                <small>
                  {loan.interestRate}% p.a. · {loan.remainingWeeks} weeks left
                </small>
              </div>
              <div>
                <b className="negative">
                  {formatMoneyMillions(loan.remainingBalance)} outstanding
                </b>
                <small>{formatMoneyMillions(loan.weeklyPayment)}m weekly</small>
              </div>
            </div>
          ))}
        </div>
      </div>
      <BoardPanel
        confidence={boardConfidence}
        objectives={boardObjectives}
        lastSeasonSummary={lastSeasonSummary}
      />
    </div>
  );
}
