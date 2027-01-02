import { SeasonReview } from "../components/SeasonReview";
import { BriefingPanel } from "../components/BriefingPanel";
import { signSponsor } from "../engine/finance";
import { SettingsPanel } from "../components/SettingsPanel";
import { RankingsPanel } from "../components/RankingsPanel";
import { formatMoneyMillions } from "../format";
import { difficultyOpponentDelta } from "../engine/difficulty";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  Building2,
  CalendarDays,
  CircleDollarSign,
  Globe,
  LayoutDashboard,
  Search,
  Shield,
  Sliders,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AwardsPanel } from "../components/AwardsPanel";
import { ClubBadge } from "../components/ClubBadge";
import { CoachPanel } from "../components/CoachPanel";
import { CupBracket } from "../components/CupBracket";
import { FinancePanel } from "../components/FinancePanel";
import { FixtureList } from "../components/FixtureList";
import { HistoryPanel } from "../components/HistoryPanel";
import { MatchConsole } from "../components/MatchConsole";
import { ScoutPanel } from "../components/ScoutPanel";
import { SquadList } from "../components/SquadList";
import { StatCard } from "../components/StatCard";
import { TransferInbox } from "../components/TransferInbox";
import { TransferMarket } from "../components/TransferMarket";
import { YouthPanel } from "../components/YouthPanel";
import { PlayerProfile } from "../components/PlayerProfile";
import { PitchView } from "../components/PitchView";
import { ClubDirectory, ClubPage } from "../components/ClubPage";
import { seedPlayers as defaultPlayers } from "../data/players";
import { scoutCandidates } from "../data/scouts";
import { createCupBracket } from "../engine/cup";
import { generateLeagueFixtures } from "../engine/fixtureGenerator";
import { AI_FORMATION, resolveEffectiveXI } from "../engine/formations";
import { isTransferWindowOpen } from "../engine/transferWindow";
import "../season.css";
import type {
  CareerSave,
  Club,
  ClubEconomy,
  Coach,
  CoachOffer,
  DashboardTab,
  Formation,
  LeagueRow,
  PlayerPosition,
  MatchResult,
  Player,
  Scout,
  TacticalStyle,
  TrainingIntensity,
  TransferOffer,
  TransferOfferStatus,
  YouthPlayer,
  GameDifficulty,
  TransferStrictness,
} from "../types";

interface DashboardPageProps {
  club: Club;
  manager?: string;
  save: CareerSave | null;
  table: LeagueRow[];
  clubs: Club[];
  onHome: () => void;
  onToast: (message: string) => void;
  onApproach: (player: Player) => void;
  onLoan: (player: Player) => void;
  onRenew: (player: Player) => void;
  onTrainingChange: (intensity: TrainingIntensity) => void;
  onTacticChange: (tactic: TacticalStyle) => void;
  onHireCoach: (coach: Coach) => void;
  onToggleStarter: (player: Player) => void;
  onAssignSlot: (position: PlayerPosition, playerId?: string) => void;
  onFormationChange: (formation: Formation) => void;
  onSuggestXI: () => void;
  onSetTransferListing: (player: Player, listing: "sale" | "loan") => void;
  onRelease: (player: Player) => void;
  onPromoteYouth: (player: YouthPlayer) => void;
  onRespond: (
    offer: TransferOffer,
    status: TransferOfferStatus,
    counterAmount?: number,
  ) => void;
  onAdvance: (result?: MatchResult) => void;
  onEconomyChange: (economy: ClubEconomy) => void;
  onUpgradeStadium: () => void;
  onRequestLoan: (
    amount: number,
    termWeeks: number,
    interestRatePercent: number,
  ) => void;
  onDismissBriefing: (id: string) => void;
  onRepayLoan: (loanId: string, amount: number) => void;
  onAssignScout: (scoutId: string, league: string) => void;
  onHireScout: (scout: Scout) => void;
  onFireScout: (scoutId: string) => void;
  onIgnoreScoutTarget: (player: Player) => void;
  onDifficultyChange: (difficulty: GameDifficulty) => void;
  onTransferStrictnessChange: (strictness: TransferStrictness) => void;
  onAcceptExternalCoachOffer: (offer: CoachOffer) => void;
  onDeclineExternalCoachOffer: (offer: CoachOffer) => void;
}

const ordinal = (position: number): string =>
  position === 1
    ? "1st"
    : position === 2
      ? "2nd"
      : position === 3
        ? "3rd"
        : `${position}th`;

export function DashboardPage({
  club,
  manager,
  save,
  table,
  clubs,
  onHome,
  onToast,
  onApproach,
  onLoan,
  onRenew,
  onTrainingChange,
  onTacticChange,
  onHireCoach,
  onToggleStarter,
  onAssignSlot,
  onFormationChange,
  onSuggestXI,
  onSetTransferListing,
  onRelease,
  onPromoteYouth,
  onRespond,
  onAdvance,
  onEconomyChange,
  onUpgradeStadium,
  onRequestLoan,
  onRepayLoan,
  onAssignScout,
  onHireScout,
  onFireScout,
  onIgnoreScoutTarget,
  onDifficultyChange,
  onTransferStrictnessChange,
  onAcceptExternalCoachOffer,
  onDeclineExternalCoachOffer,
  onDismissBriefing,
}: DashboardPageProps): JSX.Element {
  const [tab, setTab] = useState<DashboardTab>("Overview");
  const [matchConsoleOpen, setMatchConsoleOpen] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  useEffect(() => {
    const handleHire = (event: Event): void =>
      onHireCoach((event as CustomEvent<Coach>).detail);
    window.addEventListener("fut-hire-coach", handleHire);
    return () => window.removeEventListener("fut-hire-coach", handleHire);
  }, [onHireCoach]);
  const nav: Array<[DashboardTab, LucideIcon]> = [
    ["Overview", LayoutDashboard],
    ["Squad", Users],
    ["Fixtures", CalendarDays],
    ["Cup", Trophy],
    ["Transfers", ArrowLeftRight],
    ["Scouting", Search],
    ["Coaching", Shield],
    ["History", CalendarDays],
    ["Awards", Trophy],
    ["Rankings", Globe],
    ["Clubs", Building2],
    ["Finances", CircleDollarSign],
    ["Settings", Sliders],
  ];
  const currentMatchday = save?.currentMatchday || 1;
  const fixtures = useMemo(
    () => save?.fixtures || generateLeagueFixtures(clubs),
    [save?.fixtures, clubs],
  );
  const cup = save?.pendingCupRound;
  const nextFixture = useMemo(
    () =>
      cup
        ? save.cupMatches.find(
            (match) =>
              match.round === cup &&
              match.status === "scheduled" &&
              (match.homeClubId === club.id || match.awayClubId === club.id),
          )
        : fixtures.find(
            (fixture) =>
              fixture.matchday === currentMatchday &&
              !fixture.played &&
              (fixture.homeClubId === club.id ||
                fixture.awayClubId === club.id),
          ),
    [cup, save?.cupMatches, fixtures, currentMatchday, club.id],
  );
  const homeClub = useMemo(
    () => clubs.find((item) => item.id === nextFixture?.homeClubId) || club,
    [clubs, nextFixture?.homeClubId, club],
  );
  const awayClub = useMemo(
    () => clubs.find((item) => item.id === nextFixture?.awayClubId) || clubs[1],
    [clubs, nextFixture?.awayClubId],
  );
  const opponent = homeClub.id === club.id ? awayClub : homeClub;
  const leagueClubs = useMemo(
    () =>
      clubs.filter(
        (item) =>
          item.country === club.country && item.division === club.division,
      ),
    [clubs, club.country, club.division],
  );
  const displayTable = useMemo(
    () =>
      table
        .filter((row) => leagueClubs.some((c) => c.name === row.club))
        .map((row, index) => ({ ...row, pos: index + 1 })),
    [table, leagueClubs],
  );
  const standing = useMemo(
    () => displayTable.find((row) => row.club === club.name),
    [displayTable, club.name],
  );
  const cupMatches = useMemo(
    () => save?.cupMatches || createCupBracket(clubs),
    [save?.cupMatches, clubs],
  );
  const seedPlayers = useMemo(
    () => save?.players || defaultPlayers,
    [save?.players],
  );
  const selectedPlayerRecord = selectedPlayer
    ? seedPlayers.find((player) => player.id === selectedPlayer.id) ||
      selectedPlayer
    : null;
  const squad = useMemo(
    () => seedPlayers.filter((player) => player.clubId === club.id),
    [seedPlayers, club.id],
  );
  const economy = useMemo(
    () =>
      save?.economy || {
        budget: club.budget,
        stadiumCapacity: club.capacity,
        ticketPrice: 32,
        advertisingRevenue: 0.8,
        loans: [],
      },
    [save?.economy, club.budget, club.capacity],
  );
  const scouts: Scout[] = useMemo(() => save?.scouts || [], [save?.scouts]);
  const transferWindowOpen = isTransferWindowOpen(
    save?.currentDate || "2025-08-16",
  );
  const effectiveXI = (target: Club): string[] => {
    const isManagedClub = target.id === (save?.clubId ?? club.id);
    return resolveEffectiveXI(
      seedPlayers,
      target.id,
      isManagedClub ? save?.formation || "4-3-3" : AI_FORMATION,
      isManagedClub ? save?.startingXI : undefined,
    );
  };
  const homeXI = effectiveXI(homeClub);
  const awayXI = effectiveXI(awayClub);
  const homeFormation =
    homeClub.id === club.id ? save?.formation || "4-3-3" : AI_FORMATION;
  const awayFormation =
    awayClub.id === club.id ? save?.formation || "4-3-3" : AI_FORMATION;
  const scoutingProfileActions =
    selectedPlayerRecord && selectedPlayerRecord.clubId !== club.id ? (
      <>
        <button
          disabled={!transferWindowOpen}
          onClick={() => onApproach(selectedPlayerRecord)}
        >
          Buy
        </button>
        <button
          className="loan"
          disabled={!transferWindowOpen}
          onClick={() => onLoan(selectedPlayerRecord)}
        >
          Loan
        </button>
        <button
          className="ignore"
          onClick={() => {
            onIgnoreScoutTarget(selectedPlayerRecord);
            setSelectedPlayer(null);
          }}
        >
          Ignore target
        </button>
      </>
    ) : undefined;
  const runMatch = (): void => setMatchConsoleOpen(true);
  const advanceKey = `${save?.id || ""}:${save?.currentDate || ""}:${save?.pendingCupRound || ""}`;
  const advancedRef = useRef<string | null>(null);
  const advanceOnce = (result?: MatchResult): void => {
    if (advancedRef.current === advanceKey) return;
    advancedRef.current = advanceKey;
    onAdvance(result);
  };
  const completeMatch = (result: MatchResult): void => {
    setMatchConsoleOpen(false);
    advanceOnce(result);
  };

  return (
    <main className="dashboard">
      <aside>
        <div className="brand side-brand">
          <span className="brand-mark">F</span>
          <span>
            FUT <em>SIMULATOR</em>
          </span>
        </div>
        <div className="club-identity">
          <ClubBadge club={club} />
          <strong>{club.name}</strong>
          <span>{club.country}</span>
          <span>Manager: {manager}</span>
        </div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={tab === label ? "active" : ""}
              onClick={() => setTab(label)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <div className="aside-footer">
          <button onClick={onHome}>
            <X size={15} />
            Exit to start
          </button>
          {save?.matchHistory.length ? (
            <small>{save.matchHistory.length} matches saved</small>
          ) : null}
        </div>
      </aside>
      <section className="dash-content">
        <header className="dash-header">
          <div>
            <p className="eyebrow">
              {save?.season || "2025/26"} season · Matchday {currentMatchday}
            </p>
            <h1>{tab}</h1>
          </div>
          <div className="dash-actions">
            <div className="date-pill">
              <CalendarDays size={15} /> {save?.currentDate || "2025-08-16"}
            </div>
            <button
              className="advance-button"
              onClick={() => (nextFixture ? runMatch() : advanceOnce())}
            >
              {cup ? `Advance cup ${cup}` : "Advance matchday"}{" "}
              <ArrowRight size={15} />
            </button>
          </div>
        </header>
        {save && (
          <SeasonReview
            key={save.id}
            save={save}
            clubs={clubs}
            showHistoryButton={tab === "History"}
          />
        )}
        {squad.filter((player) => save?.retiringPlayerIds?.includes(player.id))
          .length > 0 && (
          <div
            className="dash-card retirement-banner"
            style={{
              background: "#fff9e6",
              border: "1px solid #f6d89b",
              color: "#8a650d",
              padding: "12px 20px",
              borderRadius: "7px",
              marginBottom: "15px",
              fontSize: "13px",
            }}
          >
            <strong>⚠️ Retirement Notice:</strong>{" "}
            {squad
              .filter((player) => save?.retiringPlayerIds?.includes(player.id))
              .map((player) => `${player.name} (Age ${player.age})`)
              .join(", ")}{" "}
            will retire at the end of this season. Plan replacements before the
            window closes!
          </div>
        )}
        {matchConsoleOpen && nextFixture && (
          <MatchConsole
            home={homeClub}
            away={awayClub}
            players={seedPlayers}
            homeXI={homeXI}
            awayXI={awayXI}
            homeFormation={homeFormation}
            awayFormation={awayFormation}
            homeTactic={
              homeClub.id === club.id
                ? save?.tacticalStyle || "Balanced"
                : "Balanced"
            }
            awayTactic={
              awayClub.id === club.id
                ? save?.tacticalStyle || "Balanced"
                : "Balanced"
            }
            managedClubId={club.id}
            difficultyDelta={difficultyOpponentDelta(
              save?.difficulty || "Normal",
            )}
            onClose={() => setMatchConsoleOpen(false)}
            onComplete={completeMatch}
          />
        )}
        {tab === "Overview" && (
          <>
            <div className="stat-cards">
              <StatCard
                label="League position"
                value={standing ? ordinal(standing.pos) : "—"}
                detail={
                  standing
                    ? `${standing.points} points · ${standing.gd > 0 ? "+" : ""}${standing.gd} GD`
                    : "No table data"
                }
                accent="green"
              />
              <StatCard
                label="Club level"
                value={club.level}
                detail="Reassessed after every season"
                accent="red"
              />
              <StatCard
                label="Transfer budget"
                value={formatMoneyMillions(economy.budget)}
                detail="Next window: 14 days"
                accent="gold"
              />
              <StatCard
                label="Next fixture"
                value={nextFixture ? `vs ${opponent.short}` : "No fixture"}
                detail={
                  nextFixture
                    ? `${homeClub.id === club.id ? "Home" : "Away"} · ${cup || `Matchday ${currentMatchday}`}`
                    : cup
                      ? "Cup bye or eliminated"
                      : "Schedule complete"
                }
                accent="blue"
              />
            </div>
            {save?.briefings?.length && (
              <BriefingPanel
                briefings={save.briefings}
                dismissedBriefings={save.dismissedBriefings}
                onDismiss={onDismissBriefing}
              />
            )}
            <div className="dash-grid">
              <div className="dash-card table-card">
                <div className="card-head">
                  <div>
                    <p className="eyebrow">
                      {save?.season || "2025/26"} · {club.country} · Division{" "}
                      {club.division}
                    </p>
                    <h2>League table</h2>
                  </div>
                  <button onClick={() => setTab("Clubs")}>
                    View all <ArrowRight size={15} />
                  </button>
                </div>
                {cup && (
                  <p className="table-cup-note">
                    {cup} in progress · league standings resume after this round
                  </p>
                )}
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>CLUB</th>
                      <th>PL</th>
                      <th>W</th>
                      <th>D</th>
                      <th>L</th>
                      <th>GD</th>
                      <th>PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayTable.map((row) => (
                      <tr
                        key={row.club}
                        className={`${row.club === club.name ? "highlight" : ""} club-row-button`}
                        onClick={() => {
                          const rowClub = clubs.find(
                            (item) => item.name === row.club,
                          );
                          if (rowClub) setSelectedClub(rowClub);
                        }}
                      >
                        <td>{row.pos}</td>
                        <td>
                          <span className="table-club">
                            <ClubBadge
                              club={clubs.find(
                                (item) => item.name === row.club,
                              )}
                              small
                            />
                            {row.club}
                          </span>
                        </td>
                        <td>{row.played}</td>
                        <td>{row.won}</td>
                        <td>{row.drawn}</td>
                        <td>{row.lost}</td>
                        <td>{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                        <td>
                          <b>{row.points}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="dash-card next-card">
                <div className="card-head">
                  <div>
                    <p className="eyebrow">Next match</p>
                    <h2>{cup || `Matchday ${currentMatchday}`}</h2>
                  </div>
                  <span className="competition">
                    {cup ? "DOMESTIC CUP" : "LEAGUE"}
                  </span>
                </div>
                <div className="match-date">
                  {save?.currentDate || "2025-08-16"} · 15:00
                </div>
                {nextFixture && (
                  <div className="fixture">
                    <div>
                      <ClubBadge club={homeClub} />
                      <strong>{homeClub.short}</strong>
                      <small>{homeClub.id === club.id ? "Home" : "Away"}</small>
                    </div>
                    <span className="versus">VS</span>
                    <div>
                      <ClubBadge club={awayClub} />
                      <strong>{awayClub.short}</strong>
                      <small>{awayClub.id === club.id ? "Home" : "Away"}</small>
                    </div>
                  </div>
                )}
                <button
                  className="primary"
                  onClick={runMatch}
                  disabled={!nextFixture}
                >
                  {nextFixture ? "Play match" : "No fixture available"}{" "}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
        {tab !== "Overview" &&
          (tab === "Fixtures" ? (
            <FixtureList
              fixtures={fixtures}
              clubs={clubs}
              currentMatchday={currentMatchday}
              season={save?.season}
            />
          ) : tab === "Squad" ? (
            <>
              <PitchView
                players={squad}
                formation={save?.formation || "4-3-3"}
                startingXI={
                  save?.startingXI ||
                  squad.slice(0, 11).map((player) => player.id)
                }
                onPlayerSelect={setSelectedPlayer}
                onAssignSlot={onAssignSlot}
              />
              <SquadList
                players={squad}
                formation={save?.formation || "4-3-3"}
                onFormationChange={onFormationChange}
                startingXI={
                  save?.startingXI ||
                  squad.slice(0, 11).map((player) => player.id)
                }
                onRenew={onRenew}
                onToggleStarter={onToggleStarter}
                onPlayerSelect={setSelectedPlayer}
                onSuggestXI={onSuggestXI}
                onSetTransferListing={onSetTransferListing}
                onRelease={onRelease}
              />
              {selectedPlayerRecord && (
                <PlayerProfile
                  player={selectedPlayerRecord}
                  clubs={clubs}
                  seasonAwards={save?.seasonAwards || []}
                  season={save?.season}
                  onClose={() => setSelectedPlayer(null)}
                />
              )}
              <YouthPanel
                players={save?.youthAcademy || []}
                onPromote={onPromoteYouth}
              />
            </>
          ) : tab === "Cup" ? (
            <>
              <CupBracket
                eyebrow={`${club.country} · Domestic cup · knockout draw`}
                matches={cupMatches.filter(
                  (match) => match.country === club.country,
                )}
                rounds={[
                  "Round of 32",
                  "Round of 16",
                  "Quarter-final",
                  "Semi-final",
                  "Final",
                ]}
                clubs={clubs}
                onSimulateRound={cup ? () => advanceOnce() : undefined}
                simulateLabel={cup ? `Simulate ${cup}` : undefined}
              />
              {!!save?.clubWorldCupMatches?.length && (
                <CupBracket
                  eyebrow="Club World Cup · top 4 league finishers"
                  title="Club World Cup bracket"
                  subtitle="Played after the final league matchday"
                  rounds={["Semi-final", "Final"]}
                  matches={save.clubWorldCupMatches}
                  clubs={clubs}
                />
              )}
            </>
          ) : tab === "Transfers" ? (
            <>
              <TransferMarket
                players={seedPlayers}
                clubs={clubs}
                currentClubId={club.id}
                offers={save?.offers || []}
                windowOpen={isTransferWindowOpen(
                  save?.currentDate || "2025-08-16",
                )}
                onApproach={onApproach}
                onLoan={onLoan}
              />
              <TransferInbox
                offers={save?.offers || []}
                players={seedPlayers}
                clubs={clubs}
                onRespond={onRespond}
                windowOpen={transferWindowOpen}
              />
            </>
          ) : tab === "Scouting" ? (
            <>
              <ScoutPanel
                scouts={scouts}
                candidates={scoutCandidates}
                players={seedPlayers}
                clubs={clubs}
                currentClub={club}
                ignoredPlayerIds={save?.ignoredScoutTargetIds || []}
                onPlayerSelect={setSelectedPlayer}
                onAssign={onAssignScout}
                onHire={onHireScout}
                onFire={onFireScout}
              />
              {selectedPlayerRecord && (
                <PlayerProfile
                  player={selectedPlayerRecord}
                  clubs={clubs}
                  seasonAwards={save?.seasonAwards || []}
                  season={save?.season}
                  onClose={() => setSelectedPlayer(null)}
                  actions={scoutingProfileActions}
                />
              )}
            </>
          ) : tab === "Coaching" ? (
            <CoachPanel
              coach={save!.coach}
              players={squad}
              trainingIntensity={save?.trainingIntensity || "Balanced"}
              tacticalStyle={save?.tacticalStyle || "Balanced"}
              onTrainingChange={onTrainingChange}
              onTacticChange={onTacticChange}
              onHire={onHireCoach}
              clubs={clubs}
              coachOffers={save?.coachOffers || []}
              onAcceptCoachOffer={(offer) => onAcceptExternalCoachOffer(offer)}
              onDeclineCoachOffer={(offer) =>
                onDeclineExternalCoachOffer(offer)
              }
            />
          ) : tab === "History" ? (
            <HistoryPanel save={save!} clubs={clubs} />
          ) : tab === "Awards" ? (
            <AwardsPanel
              players={seedPlayers}
              clubs={clubs}
              season={save?.season}
              seasonAwards={save?.seasonAwards || []}
            />
          ) : tab === "Rankings" ? (
            <RankingsPanel
              clubs={clubs}
              players={seedPlayers}
              leagueTable={table}
              trophyHistory={save?.trophyHistory || []}
              onPlayerSelect={setSelectedPlayer}
            />
          ) : tab === "Clubs" ? (
            <ClubDirectory
              clubs={clubs}
              players={seedPlayers}
              table={table}
              onSelectClub={setSelectedClub}
            />
          ) : tab === "Settings" ? (
            <SettingsPanel
              difficulty={save?.difficulty || "Normal"}
              transferStrictness={save?.transferStrictness || "Balanced"}
              onDifficultyChange={onDifficultyChange}
              onTransferStrictnessChange={onTransferStrictnessChange}
            />
          ) : tab === "Finances" ? (
            <FinancePanel
              club={club}
              season={save?.season}
              onSignSponsor={(offer) =>
                onEconomyChange(signSponsor(economy, offer))
              }
              remainingMatches={
                fixtures.filter(
                  (fixture) =>
                    !fixture.played &&
                    (fixture.homeClubId === club.id ||
                      fixture.awayClubId === club.id),
                ).length
              }
              players={squad}
              coach={save!.coach}
              scouts={scouts}
              economy={economy}
              boardConfidence={save?.boardConfidence || 65}
              boardObjectives={save?.boardObjectives || []}
              transactions={save?.transactions || []}
              onTicketPriceChange={(ticketPrice) =>
                onEconomyChange({ ...economy, ticketPrice })
              }
              onUpgradeStadium={onUpgradeStadium}
              onRequestLoan={onRequestLoan}
              onRepayLoan={onRepayLoan}
            />
          ) : (
            <div className="coming">
              <Shield size={30} />
              <h2>{tab} is ready to be built</h2>
              <p>
                The career foundation is in place. This module will connect to
                the same saved world.
              </p>
            </div>
          ))}
        {selectedPlayerRecord && tab !== "Squad" && tab !== "Scouting" && (
          <PlayerProfile
            player={selectedPlayerRecord}
            clubs={clubs}
            seasonAwards={save?.seasonAwards || []}
            season={save?.season}
            onClose={() => setSelectedPlayer(null)}
            actions={scoutingProfileActions}
          />
        )}
        {selectedClub && (
          <ClubPage
            club={selectedClub}
            clubs={clubs}
            players={seedPlayers}
            table={table}
            fixtures={fixtures}
            matchHistory={save?.matchHistory || []}
            season={save?.season}
            currentMatchday={currentMatchday}
            onClose={() => setSelectedClub(null)}
            onPlayerSelect={setSelectedPlayer}
          />
        )}
      </section>
    </main>
  );
}
