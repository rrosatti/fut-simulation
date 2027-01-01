import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { seedCoaches } from "../data/coaches";
import { seedLeagueTable } from "../data/league";
import { seedPlayers } from "../data/players";
import { createCareer } from "../data/saves";
import { scoutCandidates, seedScouts } from "../data/scouts";
import { createCupBracket } from "../engine/cup";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import { AI_FORMATION, resolveEffectiveXI } from "../engine/formations";
import { DashboardPage } from "../pages/DashboardPage";
import { AwardsPanel } from "./AwardsPanel";
import { ClubDirectory, ClubPage } from "./ClubPage";
import { PitchView } from "./PitchView";
import { BoardPanel } from "./BoardPanel";
import { CoachPanel } from "./CoachPanel";
import { CupBracket } from "./CupBracket";
import { FinancePanel } from "./FinancePanel";
import { FixtureList } from "./FixtureList";
import { HistoryPanel } from "./HistoryPanel";
import { MatchConsole } from "./MatchConsole";
import { PlayerProfile } from "./PlayerProfile";
import { RankingsPanel } from "./RankingsPanel";
import { ScoutPanel } from "./ScoutPanel";
import { SeasonReview } from "./SeasonReview";
import { SquadList } from "./SquadList";
import { StatCard } from "./StatCard";
import { TransferInbox } from "./TransferInbox";
import { TransferMarket } from "./TransferMarket";
import { YouthPanel } from "./YouthPanel";
import type { TransferOffer } from "../types";

const noop = (): void => undefined;
const club = clubs[0];

function createFixtureSave() {
  return createCareer({
    name: "UI regression save",
    manager: "Tester",
    clubId: club.id,
    leagueTable: seedLeagueTable,
    cupMatches: createCupBracket(clubs),
    economy: {
      budget: 60,
      stadiumCapacity: club.capacity,
      ticketPrice: 32,
      advertisingRevenue: 0.8,
      loans: [],
    },
    scouts: seedScouts,
    coach: seedCoaches[0],
    fixtures: generateLeagueFixtures(clubs),
    players: seedPlayers,
  });
}

const offers: TransferOffer[] = [
  {
    id: "incoming-pending",
    playerId: seedPlayers.find(
      (player) => player.clubId === club.id && player.position !== "GK",
    )!.id,
    fromClubId: clubs[1].id,
    toClubId: club.id,
    amount: 12,
    status: "pending",
    createdAt: "2025-08-16T12:00:00.000Z",
    type: "transfer",
    direction: "incoming",
  },
  {
    id: "incoming-loan",
    playerId: seedPlayers.find(
      (player) => player.clubId === club.id && player.position !== "GK",
    )!.id,
    fromClubId: clubs[2].id,
    toClubId: club.id,
    amount: 2,
    status: "pending",
    createdAt: "2025-08-16T12:00:00.000Z",
    type: "loan",
    direction: "incoming",
    durationMonths: 6,
  },
  {
    id: "outgoing-counter",
    playerId: seedPlayers.find((player) => player.clubId === clubs[1].id)!.id,
    fromClubId: club.id,
    toClubId: clubs[1].id,
    amount: 20,
    counterAmount: 24,
    status: "countered",
    createdAt: "2025-08-16T12:00:00.000Z",
    type: "transfer",
    direction: "outgoing",
  },
];

describe("UI smoke render", () => {
  it("renders every dashboard panel without crashing", () => {
    const save = {
      ...createFixtureSave(),
      offers,
      lastSeasonSummary: {
        season: "2024/25",
        champion: "Northbridge FC",
        promoted: ["Oakvale Rovers"],
        relegated: ["Harbor Town"],
        managedClubPosition: 1,
        managedClubPoints: 24,
      },
    };
    const squad = save.players.filter((player) => player.clubId === club.id);
    const fixture = save.fixtures[0];
    const home = clubs.find((item) => item.id === fixture.homeClubId)!;
    const away = clubs.find((item) => item.id === fixture.awayClubId)!;
    const panels = [
      <AwardsPanel
        key="awards"
        players={save.players}
        clubs={clubs}
        season={save.season}
        seasonAwards={save.seasonAwards}
      />,
      <BoardPanel
        key="board"
        confidence={save.boardConfidence}
        objectives={save.boardObjectives}
      />,
      <ClubDirectory
        key="club-directory"
        clubs={clubs}
        players={save.players}
        table={save.leagueTable}
        onSelectClub={noop}
      />,
      <ClubPage
        key="club-page"
        club={club}
        clubs={clubs}
        players={save.players}
        table={save.leagueTable}
        fixtures={save.fixtures}
        matchHistory={save.matchHistory}
        season={save.season}
        currentMatchday={save.currentMatchday}
        onClose={noop}
        onPlayerSelect={noop}
      />,
      <CoachPanel
        key="coach"
        coach={save.coach}
        players={squad}
        trainingIntensity={save.trainingIntensity}
        tacticalStyle={save.tacticalStyle}
        onTrainingChange={noop}
        onTacticChange={noop}
      />,
      <CupBracket key="cup" matches={save.cupMatches} clubs={clubs} />,
      <FinancePanel
        key="finance"
        club={club}
        remainingMatches={10}
        onSignSponsor={noop}
        players={squad}
        coach={save.coach}
        scouts={save.scouts}
        economy={save.economy}
        boardConfidence={save.boardConfidence}
        boardObjectives={save.boardObjectives}
        transactions={save.transactions}
        onTicketPriceChange={noop}
        onUpgradeStadium={noop}
      />,
      <FixtureList
        key="fixtures"
        fixtures={save.fixtures}
        clubs={clubs}
        currentMatchday={save.currentMatchday}
      />,
      <HistoryPanel key="history" save={save} clubs={clubs} />,
      <MatchConsole
        key="match"
        home={home}
        away={away}
        players={save.players}
        homeXI={resolveEffectiveXI(save.players, home.id, AI_FORMATION)}
        awayXI={resolveEffectiveXI(save.players, away.id, AI_FORMATION)}
        homeFormation={AI_FORMATION}
        awayFormation={AI_FORMATION}
        homeTactic="Balanced"
        awayTactic="Balanced"
        managedClubId={club.id}
        onClose={noop}
        onComplete={noop}
      />,
      <PitchView
        key="pitch"
        players={squad}
        formation={save.formation}
        startingXI={save.startingXI}
        onPlayerSelect={noop}
      />,
      <PlayerProfile
        key="profile"
        player={squad[0]}
        clubs={clubs}
        season={save.season}
        onClose={noop}
      />,
      <RankingsPanel
        key="rankings"
        clubs={clubs}
        players={save.players}
        leagueTable={save.leagueTable}
        trophyHistory={save.trophyHistory}
        onPlayerSelect={noop}
      />,
      <ScoutPanel
        key="scouts"
        scouts={save.scouts}
        candidates={scoutCandidates}
        players={save.players}
        clubs={clubs}
        currentClub={club}
        ignoredPlayerIds={save.ignoredScoutTargetIds}
        onPlayerSelect={noop}
        onAssign={noop}
        onHire={noop}
        onFire={noop}
      />,
      <SeasonReview
        key="review"
        save={save}
        clubs={clubs}
        showHistoryButton={false}
      />,
      <SquadList
        key="squad"
        players={squad}
        formation={save.formation}
        startingXI={save.startingXI}
        onFormationChange={noop}
        onToggleStarter={noop}
        onRenew={noop}
        onPlayerSelect={noop}
      />,
      <StatCard
        key="stat"
        label="Budget"
        value="£60m"
        detail="Healthy"
        accent="green"
      />,
      <TransferInbox
        key="inbox"
        offers={offers}
        players={save.players}
        clubs={clubs}
        windowOpen
        onRespond={noop}
      />,
      <TransferMarket
        key="market"
        players={save.players}
        clubs={clubs}
        currentClubId={club.id}
        offers={offers}
        windowOpen
        onApproach={noop}
        onLoan={noop}
      />,
      <YouthPanel key="youth" players={save.youthAcademy} onPromote={noop} />,
    ];

    for (const panel of panels) {
      const html = renderToStaticMarkup(panel);
      expect(html.length).toBeGreaterThan(50);
      expect(html).not.toContain("undefined");
      expect(html).not.toContain("NaN");
    }
  });

  it("shows actionable counteroffer and incoming loan controls in the inbox", () => {
    const save = createFixtureSave();
    const html = renderToStaticMarkup(
      <TransferInbox
        offers={offers}
        players={save.players}
        clubs={clubs}
        windowOpen
        onRespond={noop}
      />,
    );
    expect(html).toContain("Accept £24m");
    expect(html).toContain("Counter");
    expect(html).toContain("Incoming:");
    expect(html).toContain("Loan · 6 months");
    expect(html).toContain("Club counter-offer");
  });

  it("renders the starting XI formation pitch and club profile details", () => {
    const save = createFixtureSave();
    const squad = save.players.filter((player) => player.clubId === club.id);
    const pitchHtml = renderToStaticMarkup(
      <PitchView
        players={squad}
        formation="4-3-3"
        startingXI={save.startingXI}
        onAssignSlot={noop}
      />,
    );
    expect(pitchHtml).toContain("Matchday pitch");
    expect(pitchHtml).toContain("GK");
    expect(pitchHtml).toContain("11/11 set");
    expect(pitchHtml).toContain("Select GK");

    const clubHtml = renderToStaticMarkup(
      <ClubPage
        club={club}
        clubs={clubs}
        players={save.players}
        table={save.leagueTable}
        fixtures={save.fixtures}
        matchHistory={save.matchHistory}
        season={save.season}
        currentMatchday={save.currentMatchday}
        onClose={noop}
      />,
    );
    expect(clubHtml).toContain(club.name);
    expect(clubHtml).toContain("First team");
    expect(clubHtml).toContain("Recent results");
    expect(clubHtml).toContain("Upcoming fixtures");
    expect(clubHtml).not.toContain("NaN");
  });

  it("renders an explicit simulate round action in the cup bracket", () => {
    const html = renderToStaticMarkup(
      <CupBracket
        matches={createCupBracket(clubs)}
        clubs={clubs}
        onSimulateRound={noop}
        simulateLabel="Simulate Quarter-final"
      />,
    );
    expect(html).toContain("Simulate Quarter-final");
  });

  it("renders the full dashboard shell and each navigation tab", () => {
    const save = { ...createFixtureSave(), offers };
    const props = {
      club,
      manager: save.manager,
      save,
      table: save.leagueTable,
      clubs,
      onHome: noop,
      onToast: noop,
      onApproach: noop,
      onLoan: noop,
      onRenew: noop,
      onTrainingChange: noop,
      onTacticChange: noop,
      onHireCoach: noop,
      onToggleStarter: noop,
      onAssignSlot: noop,
      onFormationChange: noop,
      onSuggestXI: noop,
      onSetTransferListing: noop,
      onRelease: noop,
      onPromoteYouth: noop,
      onRespond: noop,
      onAdvance: noop,
      onEconomyChange: noop,
      onUpgradeStadium: noop,
      onAssignScout: noop,
      onHireScout: noop,
      onFireScout: noop,
      onIgnoreScoutTarget: noop,
      onDifficultyChange: noop,
      onTransferStrictnessChange: noop,
      onAcceptExternalCoachOffer: noop,
      onDeclineExternalCoachOffer: noop,
      onRequestLoan: noop,
      onRepayLoan: noop,
      onDismissBriefing: noop,
    };
    const html = renderToStaticMarkup(<DashboardPage {...props} />);
    expect(html).toContain("SIMULATOR");
    expect(html).toContain("League table");
    expect(html).not.toContain("NaN");
  });
});
