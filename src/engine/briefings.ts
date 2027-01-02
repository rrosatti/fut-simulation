import type { Briefing, CareerSave, Club, Player, Scout } from "../types";
import { scoutRecommendations, scoutReach } from "./scouting";
import { sponsorOffers } from "./finance";

export function createSeasonBriefing(
  save: CareerSave,
  club: Club,
  clubs: Club[],
): Briefing {
  const shortlist = scoutRecommendations(
    save.scouts,
    save.players,
    clubs,
    club,
    save.ignoredScoutTargetIds,
  )
    .slice(0, 5)
    .map(
      ({ player, club: playerClub }) =>
        `${player.name} · ${playerClub?.name ?? "Unknown"} · ${player.position} · Level ${player.level}`,
    );
  const sponsorOffersList = sponsorOffers(club.level, save.season);
  const activeSponsors = (save.economy.sponsors || []).map(
    (s) => `${s.company} · ${s.placement}${s.tier ? ` · ${s.tier}` : ""}`,
  );
  return {
    id: `season-${save.season}`,
    season: save.season,
    date: save.currentDate,
    title: `${save.season} season briefing`,
    kind: "season",
    scoutTargets: shortlist,
    adContracts: [
      ...sponsorOffersList.map(
        (o) => `${o.company} · ${o.placement}${o.tier ? ` · ${o.tier}` : ""}`,
      ),
      ...activeSponsors,
    ],
  };
}

export function createWindowBriefing(
  save: CareerSave,
  clubs: Club[],
): Briefing | undefined {
  const transferWindow = save.transferWindow === "open";
  if (!transferWindow) return undefined;
  const club = clubs.find((c) => c.id === save.clubId);
  if (!club) return undefined;
  const shortlist = scoutRecommendations(
    save.scouts,
    save.players,
    clubs,
    club,
    save.ignoredScoutTargetIds,
  )
    .slice(0, 3)
    .map(
      ({ player, club: playerClub }) =>
        `${player.name} · ${playerClub?.name ?? "Unknown"} · ${player.position} · Level ${player.level}`,
    );
  const sponsorOffersList = sponsorOffers(club.level, save.season);
  return {
    id: `window-${save.season}`,
    season: save.season,
    date: save.currentDate,
    title: `Transfer window briefing`,
    kind: "window",
    scoutTargets: shortlist,
    adContracts: sponsorOffersList.map(
      (o) => `${o.company} · ${o.placement}${o.tier ? ` · ${o.tier}` : ""}`,
    ),
  };
}
