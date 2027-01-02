export interface Club {
  id: string;
  name: string;
  country: string;
  division: number;
  level: number;
  color: string;
  stadium: string;
  capacity: number;
  budget: number;
  short: string;
}

export type GameDifficulty = 'Casual' | 'Normal' | 'Hard' | 'Legendary';
export type TransferStrictness = 'Lenient' | 'Balanced' | 'Strict';

export interface CareerSave {
  id: string;
  name: string;
  manager: string;
  clubId: string;
  createdAt: string;
  updatedAt: string;
  season: string;
  matchHistory: MatchResult[];
  leagueTable: LeagueRow[];
  offers: TransferOffer[];
  currentMatchday: number;
  pendingCupRound?: CupRound;
  currentDate: string;
  cupMatches: CupMatch[];
  clubWorldCupMatches?: CupMatch[];
  economy: ClubEconomy;
  scouts: Scout[];
  coach: Coach;
  trainingIntensity: TrainingIntensity;
  tacticalStyle: TacticalStyle;
  formation: Formation;
  startingXI: string[];
  transferWindow: 'open' | 'closed';
  boardConfidence: number;
  boardObjectives: BoardObjective[];
  clubDivisions: Record<string, number>;
  clubLevels: Record<string, number>;
  lastSeasonSummary?: SeasonSummary;
  trophyHistory: TrophyRecord[];
  fixtures: Fixture[];
  players: Player[];
  youthAcademy: YouthPlayer[];
  seasonAwards: SeasonAwards[];
  transactions: FinanceTransaction[];
  ignoredScoutTargetIds: string[];
  difficulty: GameDifficulty;
  transferStrictness: TransferStrictness;
  retiringPlayerIds: string[];
  transferHistory: TransferHistoryRecord[];
  coachHistory: CoachHistoryRecord[];
  coachOffers: CoachOffer[];
  briefings: Briefing[];
  dismissedBriefings: string[];
}

export interface TransferHistoryRecord {
  season: string;
  date: string;
  playerId: string;
  playerName: string;
  fromClubId: string;
  toClubId: string;
  amount: number;
  type: "transfer" | "loan";
}

export interface CoachHistoryRecord {
  season: string;
  date: string;
  coachName: string;
  action: "appointed";
  fee: number;
}

export interface SeasonSummary {
  levelBefore?: number;
  levelAfter?: number;
  objectivesMet?: number;
  objectivesTotal?: number;
  youngsters?: string[];
  promotedYouth?: string[];
  season: string;
  champion: string;
  promoted: string[];
  relegated: string[];
  relegatedPosition?: number;
  promotedPosition?: number;
  managedClubPosition: number;
  managedClubPoints: number;
}

export type TrophyCompetition = "League" | "Domestic Cup" | "Club World Cup";

export interface TrophyRecord {
  season: string;
  competition: TrophyCompetition;
  clubId: string;
}

export interface Briefing {
  id: string;
  season: string;
  date: string;
  title: string;
  kind: "season" | "window";
  scoutTargets: string[];
  adContracts: string[];
}

export interface YouthPlayer {
  id: string;
  name: string;
  clubId: string;
  position: PlayerPosition;
  age: number;
  level: number;
  potential: number;
  joinedAt: string;
}

export interface PlayerSeasonHistory {
  season: string;
  clubId: string;
  appearances: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  goalsConceded: number;
}

export interface SeasonAwards {
  season: string;
  goldenBootPlayerId?: string;
  goldenGlovePlayerId?: string;
  playerOfTheSeasonPlayerId?: string;
}

export type FinanceCategory =
  | "tickets"
  | "advertising"
  | "wages"
  | "transfer"
  | "loan"
  | "coach"
  | "scout"
  | "stadium"
  | "renewal"
  | "other";

export interface FinanceTransaction {
  id: string;
  season: string;
  date: string;
  description: string;
  category: FinanceCategory;
  amount: number;
  balanceAfter: number;
}

export type SponsorTier = "Huge" | "Big" | "Mid" | "Small";

export interface SponsorContract {
  company: string;
  placement: "Shirt" | "Stadium boards" | "Matchday";
  payment: number;
  tier?: SponsorTier;
}

export interface FinancialLoan {
  id: string;
  amount: number;
  interestRate: number;
  termWeeks: number;
  remainingWeeks: number;
  weeklyPayment: number;
  remainingBalance: number;
  nextDueDate: string;
}

export interface ClubEconomy {
  sponsors?: SponsorContract[];
  budget: number;
  stadiumCapacity: number;
  ticketPrice: number;
  advertisingRevenue: number;
  loans: FinancialLoan[];
}

export interface BoardObjective {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  completed: boolean;
  reward: number;
}

export interface Scout {
  id: string;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  assignedLeague: string;
  salary: number;
}

export interface Coach {
  id: string;
  name: string;
  style: string;
  rating: number;
  salary: number;
  contractYears: number;
  jobSecurity: number;
}

export interface LeagueRow {
  pos: number;
  club: string;
  clubId?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  gd: number;
  gf?: number;
}

export type DashboardTab =
  | "Overview"
  | "Squad"
  | "Fixtures"
  | "Cup"
  | "Transfers"
  | "Scouting"
  | "Coaching"
  | "History"
  | "Awards"
  | "Rankings"
  | "Clubs"
  | "Finances"
  | "Settings";

export type TrainingIntensity = "Recovery" | "Balanced" | "Intensive";
export type TacticalStyle =
  | "Balanced"
  | "Possession"
  | "Counter-Attack"
  | "High Press";
export type Formation = "4-3-3" | "4-4-2" | "3-5-2" | "4-2-3-1";

export type CupRound =
  | "Round of 32"
  | "Round of 16"
  | "Quarter-final"
  | "Semi-final"
  | "Final";

export interface CupMatch {
  id: string;
  round: CupRound;
  country?: string;
  homeClubId?: string;
  awayClubId?: string;
  homeLabel?: string;
  awayLabel?: string;
  status: "scheduled" | "played";
  homeGoals?: number;
  awayGoals?: number;
  homePenalties?: number;
  awayPenalties?: number;
  winnerClubId?: string;
}

export type PlayerPosition =
  | "GK"
  | "LB"
  | "RB"
  | "CB"
  | "DM"
  | "MD"
  | "WG"
  | "FW";

export interface Player {
  id: string;
  name: string;
  clubId: string;
  position: PlayerPosition;
  age: number;
  level: number;
  transferListing?: "sale" | "loan";
  goals: number;
  assists: number;
  appearances: number;
  minutesPlayed: number;
  cleanSheets: number;
  goalsConceded: number;
  salary: number;
  contractYearsRemaining: number;
  marketValue: number;
  injured: boolean;
  condition: number;
  morale: number;
  injuryWeeks: number;
  yellowCards: number;
  redCards: number;
  suspensionWeeks: number;
  loanedFromClubId?: string;
  loanUntil?: string;
  positionModifiers?: Partial<Record<PlayerPosition, number>>;
  superstar: boolean;
  seasonHistory: PlayerSeasonHistory[];
}

export type TransferOfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "countered"
  | "expired";

export interface TransferOffer {
  id: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  amount: number;
  counterAmount?: number;
  status: TransferOfferStatus;
  createdAt: string;
  type: "transfer" | "loan";
  direction?: "incoming" | "outgoing";
  durationMonths?: number;
  negotiationRound?: number;
}

export interface CoachOffer {
  id: string;
  coachId: string;
  clubFrom: string;
  clubTo: string;
  offerType: "hire" | "decline";
  amount: number;
  status: "pending" | "accepted" | "rejected" | "expired";
  createdAt: string;
  generatedAt: string;
  reason?: string;
}

export interface MatchResult {
  homeClub: string;
  awayClub: string;
  homeClubId?: string;
  awayClubId?: string;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  possession: [number, number];
  homeYellowCards?: number;
  awayYellowCards?: number;
  homeRedCards?: number;
  awayRedCards?: number;
  matchday?: number;
  competition?: string;
  substitutions?: MatchSubstitution[];
  segments?: MatchSegment[];
  events?: MatchEvent[];
}

export interface MatchSubstitution {
  clubId: string;
  outgoingPlayerId: string;
  incomingPlayerId: string;
  minute: number;
}

export interface MatchSegment {
  homeClub: string;
  awayClub: string;
  startMinute: number;
  endMinute: number;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homePossession: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
  events?: MatchEvent[];
  stoppedOnRedCard?: boolean;
}

export type MatchEventType = "goal" | "yellow-card" | "red-card" | "foul";
export type MatchEventSide = "home" | "away";

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  side: MatchEventSide;
  clubId: string;
  clubName: string;
  playerId?: string;
  playerName?: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  homeScore: number;
  awayScore: number;
}

export interface Fixture {
  id: string;
  matchday: number;
  leg: 1 | 2;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  result?: MatchResult;
}
