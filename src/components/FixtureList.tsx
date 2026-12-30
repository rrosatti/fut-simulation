import { CalendarDays } from "lucide-react";
import type { Club, Fixture } from "../types";
import { ClubBadge } from "./ClubBadge";
import "../fixtures.css";

interface FixtureListProps {
  fixtures: Fixture[];
  clubs: Club[];
  currentMatchday?: number;
  season?: string;
}

export function FixtureList({
  fixtures,
  clubs,
  currentMatchday,
  season = "2025/26",
}: FixtureListProps): JSX.Element {
  return (
    <div className="dash-card fixtures-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">League · {season}</p>
          <h2>League fixtures</h2>
        </div>
        <span className="competition">HOME &amp; AWAY</span>
      </div>
      <div className="fixture-list">
        {fixtures.slice(0, 10).map((fixture) => {
          const home = clubs.find((club) => club.id === fixture.homeClubId);
          const away = clubs.find((club) => club.id === fixture.awayClubId);
          const current = fixture.matchday === currentMatchday;
          return (
            <div
              className={`fixture-row ${current ? "current-fixture" : ""}`}
              key={fixture.id}
            >
              <span className="fixture-round">
                <CalendarDays size={14} /> MD {fixture.matchday}
              </span>
              <span className="fixture-team">
                <ClubBadge club={home} small />
                {home?.name}
              </span>
              <span className="fixture-at">
                {fixture.result
                  ? `${fixture.result.homeGoals} — ${fixture.result.awayGoals}`
                  : "vs"}
              </span>
              <span className="fixture-team">
                <ClubBadge club={away} small />
                {away?.name}
              </span>
              <span
                className={`fixture-status ${fixture.played ? "played" : ""}`}
              >
                {fixture.played ? "Played" : current ? "Current" : "Upcoming"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
