import { Award, BriefcaseBusiness, ShieldCheck } from "lucide-react";
import { seedCoaches } from "../data/coaches";
import type {
  Club,
  Coach,
  CoachOffer,
  Player,
  TacticalStyle,
  TrainingIntensity,
} from "../types";
import "../coaching.css";

interface CoachPanelProps {
  coach: Coach;
  players: Player[];
  trainingIntensity: TrainingIntensity;
  tacticalStyle: TacticalStyle;
  onTrainingChange: (intensity: TrainingIntensity) => void;
  onTacticChange: (tactic: TacticalStyle) => void;
  onHire?: (coach: Coach) => void;
  clubs?: Club[];
  coachOffers?: CoachOffer[];
  onAcceptCoachOffer?: (offer: CoachOffer) => void;
  onDeclineCoachOffer?: (offer: CoachOffer) => void;
}

export function CoachPanel({
  coach,
  players,
  trainingIntensity,
  tacticalStyle,
  onTrainingChange,
  onTacticChange,
  onHire = () => undefined,
  clubs = [],
  coachOffers = [],
  onAcceptCoachOffer = () => undefined,
  onDeclineCoachOffer = () => undefined,
}: CoachPanelProps): JSX.Element {
  const averageLevel = players.length
    ? Math.round(
        players.reduce((total, player) => total + player.level, 0) /
          players.length,
      )
    : 0;
  return (
    <div className="coaching-stack">
      <div className="coach-hero">
        <div className="coach-avatar">
          {coach.name
            .split(" ")
            .map((part) => part[0])
            .join("")}
        </div>
        <div>
          <p className="eyebrow">Head coach · First team</p>
          <h2>{coach.name}</h2>
          <p>{coach.style}</p>
        </div>
        <div className="coach-rating">
          <small>RATING</small>
          <strong>{coach.rating}</strong>
        </div>
      </div>
      <div className="coach-grid">
        <div className="coach-card">
          <BriefcaseBusiness size={18} />
          <span>Contract</span>
          <strong>{coach.contractYears} years</strong>
          <small>£{coach.salary}m annual salary</small>
        </div>
        <div className="coach-card">
          <Award size={18} />
          <span>Coaching rating</span>
          <strong>{coach.rating}/100</strong>
          <small>Squad development impact</small>
        </div>
        <div className="coach-card">
          <ShieldCheck size={18} />
          <span>Job security</span>
          <strong>{coach.jobSecurity}%</strong>
          <small>Based on current performance</small>
        </div>
      </div>
      {coachOffers.filter((offer) => offer.status === "pending").length > 0 && (
        <div className="dash-card training-card">
          <div className="card-head">
            <div>
              <p className="eyebrow">INCOMING COACH OFFERS</p>
              <h2>External coach approaches</h2>
            </div>
          </div>
          <div className="training-options">
            {coachOffers
              .filter((offer) => offer.status === "pending")
              .map((offer) => {
                const targetClub = clubs.find(
                  (club) => club.id === offer.clubTo,
                );
                return (
                  <div key={offer.id} className="coach-offer">
                    <strong>
                      {targetClub?.name || offer.clubTo} offer for {coach.name}
                    </strong>
                    <small>{offer.reason}</small>
                    <small>
                      Fee: £{offer.amount}m ·{" "}
                      <button
                        className="btn btn-primary"
                        onClick={() => onAcceptCoachOffer(offer)}
                      >
                        Accept
                      </button>
                      <button
                        className="btn btn-secondary"
                        onClick={() => onDeclineCoachOffer(offer)}
                      >
                        Decline
                      </button>
                    </small>
                  </div>
                );
              })}
          </div>
        </div>
      )}
      <div className="dash-card training-card">
        <div className="card-head">
          <div>
            <p className="eyebrow">STAFF MARKET</p>
            <h2>Hire a new head coach</h2>
          </div>
        </div>
        <div className="training-options">
          {seedCoaches
            .filter((candidate) => candidate.id !== coach.id)
            .map((candidate) => (
              <button
                key={candidate.id}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("fut-hire-coach", { detail: candidate }),
                  )
                }
              >
                <strong>
                  {candidate.name} · {candidate.rating}
                </strong>
                <small>
                  {candidate.style} · £{candidate.salary}m annual salary
                </small>
              </button>
            ))}
        </div>
      </div>
      <div className="dash-card training-card">
        <div className="card-head">
          <div>
            <p className="eyebrow">WEEKLY TRAINING PLAN</p>
            <h2>Set squad intensity</h2>
          </div>
          <span className="competition">AVG LVL {averageLevel}</span>
        </div>
        <div className="training-options">
          {(["Recovery", "Balanced", "Intensive"] as TrainingIntensity[]).map(
            (intensity) => (
              <button
                key={intensity}
                className={trainingIntensity === intensity ? "selected" : ""}
                onClick={() => onTrainingChange(intensity)}
              >
                <strong>{intensity}</strong>
                <small>
                  {intensity === "Recovery"
                    ? "Restore condition and reduce injury risk"
                    : intensity === "Balanced"
                      ? "Steady development with normal fatigue"
                      : "Faster growth for young players, higher fatigue"}
                </small>
              </button>
            ),
          )}
        </div>
      </div>
      <div className="dash-card training-card">
        <div className="card-head">
          <div>
            <p className="eyebrow">MATCH TACTICS</p>
            <h2>Choose your approach</h2>
          </div>
          <span className="competition">{tacticalStyle.toUpperCase()}</span>
        </div>
        <div className="training-options">
          {(
            [
              "Balanced",
              "Possession",
              "Counter-Attack",
              "High Press",
            ] as TacticalStyle[]
          ).map((tactic) => (
            <button
              key={tactic}
              className={tacticalStyle === tactic ? "selected" : ""}
              onClick={() => onTacticChange(tactic)}
            >
              <strong>{tactic}</strong>
              <small>
                {tactic === "Possession"
                  ? "Control the ball and tilt possession"
                  : tactic === "Counter-Attack"
                    ? "Trade possession for direct threat"
                    : tactic === "High Press"
                      ? "Create pressure and extra shots"
                      : "No tactical trade-off"}
              </small>
            </button>
          ))}
        </div>
      </div>
      <div className="dash-card coach-note">
        <p className="eyebrow">COACHING PROFILE</p>
        <h2>Managerial identity</h2>
        <p>
          {coach.name} prefers {coach.style.toLowerCase()} and is currently
          focused on improving squad consistency across the league campaign.
        </p>
      </div>
    </div>
  );
}
