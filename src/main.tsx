import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import './styles.css';
import { clubs } from './data/clubs';
import { seedLeagueTable } from './data/league';
import { createCareer, listSaves, saveCareers } from './data/saves';
import { applyMatchToTable } from './engine/leagueTable';
import { advanceMatchday } from './engine/season';
import { createCupBracket } from './engine/cup';
import { simulateCupRound } from './engine/cupSimulation';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { seedScouts } from './data/scouts';
import { seedCoaches } from './data/coaches';
import { seedPlayers } from './data/players';
import { generateLeagueFixtures } from './engine/fixtureGenerator';
import { applyMatchCondition, applyMatchDiscipline, applyMatchMorale, applyMatchPlayerStats } from './engine/playerStats';
import { isTransferWindowOpen } from './engine/transferWindow';
import { refreshBoard } from './engine/board';
import { createBoardObjectives } from './engine/board';
import { AI_FORMATION, EffectiveXIMap, GROUP_LABELS, canAddPlayerToStartingXI, getPlayerGroup, rebuildStartingXI, resolveEffectiveXI } from './engine/formations';
import { applyMatchdayFinance, applyTransactions } from './engine/finance';
import type { CareerSave, Club, ClubEconomy, FinanceCategory, Formation, LeagueRow, MatchResult, Player, Scout, TacticalStyle, TrainingIntensity, TransferOffer, YouthPlayer } from './types';

function buildEffectiveXIs(save: CareerSave, clubNames: string[]): EffectiveXIMap {
  const effectiveXIs: EffectiveXIMap = {};
  clubNames.forEach((name) => {
    const clubId = clubs.find((club) => club.name === name)?.id;
    if (!clubId || effectiveXIs[clubId]) return;
    const isManagedClub = clubId === save.clubId;
    effectiveXIs[clubId] = resolveEffectiveXI(save.players, clubId, isManagedClub ? save.formation : AI_FORMATION, isManagedClub ? save.startingXI : undefined);
  });
  return effectiveXIs;
}

function getCareerClubs(save: CareerSave): Club[] {
  return clubs.map((club) => ({ ...club, level: save.clubLevels?.[club.id] ?? club.level }));
}

function recordClubTransaction(save: CareerSave, description: string, category: FinanceCategory, amount: number): CareerSave {
  const finance = applyTransactions(save.transactions, save.economy.budget, save.season, save.currentDate, [{ description, category, amount }]);
  return { ...save, economy: { ...save.economy, budget: finance.balance }, transactions: finance.transactions };
}

function App(): JSX.Element {
  const [saves, setSaves] = useState<CareerSave[]>(listSaves);
  const [manager, setManager] = useState<string>('');
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0].id);
  const [saveName, setSaveName] = useState<string>('');
  const [toast, setToast] = useState<string>('');
  const club = clubs.find((item) => item.id === selectedClubId) || clubs[0];
  const clubTable = useMemo(() => seedLeagueTable.map((row) => row.club === club.name ? { ...row, club: club.name } : row), [club.name]);
  const navigate = useNavigate();

  const notify = (message: string): void => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const createSave = (): void => {
    if (!manager.trim() || !saveName.trim()) return notify('Add your manager name and a save name first.');
    const item = createCareer({ name: saveName, manager, clubId: club.id, leagueTable: seedLeagueTable, cupMatches: createCupBracket(clubs), economy: { budget: club.budget, stadiumCapacity: club.capacity, ticketPrice: 32, advertisingRevenue: 0.8 }, scouts: seedScouts, coach: seedCoaches[0], fixtures: generateLeagueFixtures(clubs), players: seedPlayers });
    const next = [item, ...saves];
    setSaves(next);
    saveCareers(next);
    navigate(`/career/${item.id}`);
  };
  const openSave = (item: CareerSave): void => { setSelectedClubId(item.clubId); navigate(`/career/${item.id}`); };
  const deleteSave = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save || !window.confirm(`Delete "${save.name}"? This cannot be undone.`)) return;
    const next = saves.filter((item) => item.id !== saveId);
    setSaves(next);
    saveCareers(next);
    notify('Career save deleted.');
  };
  const recordMatch = (saveId: string, result: MatchResult): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const recorded = { ...result, matchday: result.matchday || save.currentMatchday, competition: result.competition || 'League' };
    const alreadyPlayed = save.fixtures.some((fixture) => fixture.result?.homeClub === recorded.homeClub && fixture.result?.awayClub === recorded.awayClub);
    if (alreadyPlayed) return notify('That fixture has already been recorded.');
    const careerClubs = getCareerClubs(save);
    const fixtures = save.fixtures.map((fixture) => fixture.result ? fixture : fixture.homeClubId === careerClubs.find((club) => club.name === recorded.homeClub)?.id && fixture.awayClubId === careerClubs.find((club) => club.name === recorded.awayClub)?.id && fixture.matchday === recorded.matchday ? { ...fixture, played: true, result: recorded } : fixture);
    const managedClub = careerClubs.find((club) => club.id === save.clubId) || careerClubs[0];
    const hasManagedMatch = recorded.homeClub === managedClub.name || recorded.awayClub === managedClub.name;
    const finance = applyMatchdayFinance(save, hasManagedMatch);
    const effectiveXIs = buildEffectiveXIs(save, [recorded.homeClub, recorded.awayClub]);
    const next = saves.map((item) => item.id === saveId ? refreshBoard({
      ...item,
      matchHistory: [...item.matchHistory, recorded],
      leagueTable: applyMatchToTable(item.leagueTable, recorded),
      fixtures,
      players: applyMatchMorale(applyMatchDiscipline(applyMatchPlayerStats(applyMatchCondition(item.players, [recorded], careerClubs, effectiveXIs), [recorded], careerClubs, effectiveXIs), [recorded], careerClubs), [recorded], careerClubs),
      economy: finance.economy,
      transactions: finance.transactions
    }, managedClub) : item);
    setSaves(next);
    saveCareers(next);
  };
  const submitOffer = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (!isTransferWindowOpen(save.currentDate)) return notify('The transfer window is currently closed.');
    if (save.economy.budget < player.marketValue) return notify('The club cannot afford this transfer offer.');
    const outcome: TransferOffer['status'] = player.level >= 75 ? 'countered' : player.level % 3 === 0 ? 'rejected' : 'accepted';
    const offer: TransferOffer = { id: `${saveId}-${player.id}-${Date.now()}`, playerId: player.id, fromClubId: save.clubId, toClubId: player.clubId, amount: player.marketValue, status: outcome, createdAt: new Date().toISOString(), type: 'transfer', direction: 'outgoing' };
    const next = saves.map((item) => item.id === saveId ? { ...(outcome === 'accepted' ? recordClubTransaction(item, `Transfer fee: ${player.name}`, 'transfer', -offer.amount) : item), offers: [...item.offers, offer], players: outcome === 'accepted' ? item.players.map((current) => current.id === player.id ? { ...current, clubId: item.clubId } : current) : item.players } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${player.name}: ${outcome === 'accepted' ? 'approach accepted' : outcome === 'countered' ? 'counter-offer received' : 'approach declined'}.`);
  };
  const submitLoan = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (!isTransferWindowOpen(save.currentDate)) return notify('The transfer window is currently closed.');
    const durationMonths = 6;
    const loanFee = Math.round(player.salary * durationMonths / 12 * 10) / 10;
    if (save.economy.budget < loanFee) return notify('The club cannot afford this loan offer.');
    const outcome: TransferOffer['status'] = player.level >= 78 ? 'countered' : player.level % 2 === 0 ? 'accepted' : 'rejected';
    const offer: TransferOffer = { id: `${saveId}-${player.id}-loan-${Date.now()}`, playerId: player.id, fromClubId: save.clubId, toClubId: player.clubId, amount: loanFee, status: outcome, createdAt: new Date().toISOString(), type: 'loan', durationMonths, direction: 'outgoing' };
    const loanUntil = new Date(new Date(save.currentDate).setMonth(new Date(save.currentDate).getMonth() + durationMonths)).toISOString().slice(0, 10);
    const next = saves.map((item) => item.id === saveId ? { ...(outcome === 'accepted' ? recordClubTransaction(item, `Loan fee: ${player.name}`, 'loan', -offer.amount) : item), offers: [...item.offers, offer], players: outcome === 'accepted' ? item.players.map((current) => current.id === player.id ? { ...current, clubId: item.clubId, loanedFromClubId: current.clubId, loanUntil } : current) : item.players } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${player.name}: loan ${outcome === 'accepted' ? 'accepted' : outcome === 'countered' ? 'countered' : 'declined'}.`);
  };
  const renewContract = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const signingBonus = Math.round(player.salary * 0.75 * 10) / 10;
    if (save.economy.budget < signingBonus) return notify('The club cannot afford this renewal bonus.');
    const next = saves.map((item) => item.id === saveId ? { ...recordClubTransaction(item, `Contract renewal bonus: ${player.name}`, 'renewal', -signingBonus), players: item.players.map((current) => current.id === player.id ? { ...current, salary: Math.round(current.salary * 1.1 * 10) / 10, contractYearsRemaining: 3 } : current) } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${player.name} renewed for three seasons.`);
  };
  const updateTraining = (saveId: string, trainingIntensity: TrainingIntensity): void => {
    const next = saves.map((item) => item.id === saveId ? { ...item, trainingIntensity } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${trainingIntensity} training selected.`);
  };
  const updateTactic = (saveId: string, tacticalStyle: TacticalStyle): void => {
    const next = saves.map((item) => item.id === saveId ? { ...item, tacticalStyle } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${tacticalStyle} tactic selected.`);
  };
  const hireCoach = (saveId: string, coach: import('./types').Coach): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const fee = Math.round(coach.salary * 0.75 * 10) / 10;
    if (save.economy.budget < fee) return notify('The club cannot afford this coaching appointment.');
    const next = saves.map((item) => item.id === saveId ? { ...recordClubTransaction(item, `Coach appointment fee: ${coach.name}`, 'coach', -fee), coach } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${coach.name} appointed as head coach.`);
  };
  const updateStartingXI = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const selected = save.startingXI.includes(player.id);
    if (!selected && !canAddPlayerToStartingXI(save.players, save.formation, save.startingXI, player)) return notify(`The ${save.formation} formation already has a full ${GROUP_LABELS[getPlayerGroup(player)]} line.`);
    const startingXI = selected ? save.startingXI.filter((id) => id !== player.id) : [...save.startingXI, player.id];
    const next = saves.map((item) => item.id === saveId ? { ...item, startingXI } : item);
    setSaves(next);
    saveCareers(next);
  };
  const updateFormation = (saveId: string, formation: Formation): void => {
    const next = saves.map((item) => item.id === saveId ? { ...item, formation, startingXI: rebuildStartingXI(item.players, item.clubId, formation, item.startingXI) } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${formation} selected — starting XI rebuilt.`);
  };
  const promoteYouth = (saveId: string, youth: YouthPlayer): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const promoted: Player = { id: youth.id, name: youth.name, clubId: save.clubId, position: youth.position, age: youth.age, level: youth.level, goals: 0, assists: 0, appearances: 0, minutesPlayed: 0, cleanSheets: 0, goalsConceded: 0, salary: Math.round((youth.level * 0.03 + 0.2) * 10) / 10, marketValue: Math.round((youth.level * youth.level * 0.008 + 1) * 10) / 10, injured: false, condition: 100, morale: 75, injuryWeeks: 0, yellowCards: 0, redCards: 0, suspensionWeeks: 0, contractYearsRemaining: 3, superstar: youth.potential >= 85, seasonHistory: [] };
    const next = saves.map((item) => item.id === saveId ? { ...item, players: [...item.players, promoted], youthAcademy: item.youthAcademy.filter((candidate) => candidate.id !== youth.id) } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${youth.name} promoted to the first team.`);
  };
  const respondToOffer = (saveId: string, offer: TransferOffer, status: TransferOffer['status']): void => {
    const currentSave = saves.find((item) => item.id === saveId);
    if (!currentSave) return;
    const player = currentSave.players.find((item) => item.id === offer.playerId);
    if (status === 'accepted' && !isTransferWindowOpen(currentSave.currentDate)) return notify('The transfer window is currently closed.');
    const incoming = offer.direction === 'incoming' || offer.fromClubId !== currentSave.clubId;
    const transactionCategory: FinanceCategory = offer.type === 'loan' ? 'loan' : 'transfer';
    const transactionDescription = incoming ? `${offer.type === 'loan' ? 'Loan income' : 'Transfer sale'}: ${player?.name || 'Player'}` : `${offer.type === 'loan' ? 'Loan fee' : 'Transfer purchase'}: ${player?.name || 'Player'}`;
    const transactionAmount = incoming ? offer.amount : -offer.amount;
    if (status === 'accepted' && !incoming && currentSave.players.filter((candidate) => candidate.clubId === currentSave.clubId).length <= 11) return notify('Your club must keep at least 11 first-team players.');
    if (status === 'accepted' && !incoming && currentSave.economy.budget < offer.amount) return notify('The club cannot afford this transfer fee.');
    const loanUntil = offer.type === 'loan' ? new Date(new Date(currentSave.currentDate).setMonth(new Date(currentSave.currentDate).getMonth() + (offer.durationMonths || 6))).toISOString().slice(0, 10) : undefined;
    const next = saves.map((item) => item.id === saveId ? { ...(status === 'accepted' ? recordClubTransaction(item, transactionDescription, transactionCategory, transactionAmount) : item), offers: item.offers.map((current) => current.id === offer.id ? { ...current, status, counterAmount: status === 'countered' ? Math.round(current.amount * 1.15 * 10) / 10 : current.counterAmount } : current), players: status === 'accepted' && player ? item.players.map((current) => current.id === player.id ? { ...current, clubId: incoming ? offer.fromClubId : item.clubId, loanedFromClubId: offer.type === 'loan' ? (incoming ? item.clubId : current.clubId) : undefined, loanUntil } : current) : item.players } : item);
    setSaves(next);
    saveCareers(next);
    notify(status === 'countered' ? 'Counter-offer sent.' : `Offer ${status}.`);
  };
  const generateIncomingOffer = (save: CareerSave): TransferOffer | null => {
    if (!isTransferWindowOpen(save.currentDate)) return null;
    const player = save.players.filter((candidate) => candidate.clubId === save.clubId && candidate.position !== 'GK').sort((first, second) => second.level - first.level)[0];
    const buyer = clubs.find((candidate) => candidate.id !== save.clubId);
    if (!player || !buyer || save.offers.some((offer) => offer.playerId === player.id && offer.status === 'pending')) return null;
    return { id: `${save.id}-${player.id}-incoming-${Date.now()}`, playerId: player.id, fromClubId: buyer.id, toClubId: save.clubId, amount: Math.round(player.marketValue * 1.1 * 10) / 10, status: 'pending', createdAt: new Date().toISOString(), type: 'transfer', direction: 'incoming' };
  };
  const advanceDay = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const careerClubs = getCareerClubs(save);
    const advanced = advanceMatchday(save, careerClubs);
    const managedClub = careerClubs.find((club) => club.id === save.clubId) || careerClubs[0];
    const refreshed = refreshBoard(advanced.save, managedClub);
    const nextManagedLevel = refreshed.clubLevels?.[managedClub.id] ?? managedClub.level;
    const evaluated = advanced.seasonEnded
      ? refreshBoard({ ...refreshed, boardConfidence: Math.max(50, refreshed.boardConfidence), boardObjectives: createBoardObjectives(nextManagedLevel) }, managedClub)
      : refreshed;
    const incoming = !advanced.seasonEnded ? generateIncomingOffer(evaluated) : null;
    const next = saves.map((item) => item.id === saveId ? { ...evaluated, offers: incoming ? [...evaluated.offers, incoming] : evaluated.offers } : item);
    setSaves(next);
    saveCareers(next);
    notify(advanced.seasonEnded ? `${save.season} complete. Welcome to ${advanced.save.season}.` : `Matchday ${save.currentMatchday} completed. ${advanced.results.length} matches saved.`);
  };
  const advanceCup = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const careerClubs = getCareerClubs(save);
    const cupMatches = simulateCupRound(save.cupMatches, careerClubs);
    if (cupMatches === save.cupMatches || cupMatches.every((match, index) => match.status === save.cupMatches[index]?.status)) return notify('No cup round is ready to simulate.');
    const newCupResults = cupMatches.filter((match) => match.status === 'played' && !save.cupMatches.some((previous) => previous.id === match.id && previous.status === 'played')).map((match): MatchResult => ({ homeClub: careerClubs.find((club) => club.id === match.homeClubId)?.name || match.homeLabel || 'Unknown', awayClub: careerClubs.find((club) => club.id === match.awayClubId)?.name || match.awayLabel || 'Unknown', homeGoals: match.homeGoals || 0, awayGoals: match.awayGoals || 0, homeShots: 0, awayShots: 0, possession: [50, 50], competition: 'Domestic Cup' }));
    const next = saves.map((item) => item.id === saveId ? refreshBoard({ ...item, cupMatches, matchHistory: [...item.matchHistory, ...newCupResults], players: newCupResults.length ? applyMatchPlayerStats(item.players, newCupResults, careerClubs, buildEffectiveXIs(item, newCupResults.flatMap((result) => [result.homeClub, result.awayClub]))) : item.players }, careerClubs.find((club) => club.id === item.clubId) || careerClubs[0]) : item);
    setSaves(next);
    saveCareers(next);
    notify('Cup round simulated and bracket updated.');
  };
  const updateEconomy = (saveId: string, economy: ClubEconomy): void => {
    const next = saves.map((item) => item.id === saveId ? { ...item, economy } : item);
    setSaves(next);
    saveCareers(next);
  };
  const upgradeStadium = (saveId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    const cost = Math.round((save.economy.stadiumCapacity * 0.15) / 1000 * 10) / 10;
    if (save.economy.budget < cost) return notify('The club cannot afford this stadium upgrade.');
    const transaction = recordClubTransaction(save, 'Stadium capacity upgrade', 'stadium', -cost);
    const next = saves.map((item) => item.id === saveId ? { ...transaction, economy: { ...transaction.economy, stadiumCapacity: Math.round(save.economy.stadiumCapacity * 1.15) } } : item);
    setSaves(next);
    saveCareers(next);
    notify('Stadium capacity increased.');
  };
  const assignScout = (saveId: string, scoutId: string, league: string): void => {
    const next = saves.map((item) => item.id === saveId ? { ...item, scouts: item.scouts.map((scout) => scout.id === scoutId ? { ...scout, assignedLeague: league } : scout) } : item);
    setSaves(next);
    saveCareers(next);
  };
  const hireScout = (saveId: string, scout: Scout): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (save.scouts.length >= 5) return notify('The scouting department already has five scouts.');
    if (save.scouts.some((current) => current.id === scout.id)) return notify('That scout already works for the club.');
    const appointmentFee = Math.round(scout.salary * 0.75 * 10) / 10;
    if (save.economy.budget < appointmentFee) return notify('The club cannot afford this scouting appointment.');
    const next = saves.map((item) => item.id === saveId ? { ...recordClubTransaction(item, `Scout appointment fee: ${scout.name}`, 'scout', -appointmentFee), scouts: [...item.scouts, scout] } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${scout.name} joined the scouting department.`);
  };
  const fireScout = (saveId: string, scoutId: string): void => {
    const save = saves.find((item) => item.id === saveId);
    const scout = save?.scouts.find((item) => item.id === scoutId);
    if (!save || !scout) return;
    const severance = Math.round(scout.salary * 0.25 * 10) / 10;
    const next = saves.map((item) => item.id === saveId ? { ...recordClubTransaction(item, `Scout severance: ${scout.name}`, 'scout', -severance), scouts: item.scouts.filter((current) => current.id !== scoutId) } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${scout.name} left the scouting department.`);
  };
  const ignoreScoutTarget = (saveId: string, player: Player): void => {
    const save = saves.find((item) => item.id === saveId);
    if (!save) return;
    if (save.ignoredScoutTargetIds.includes(player.id)) return notify(`${player.name} is already ignored.`);
    const next = saves.map((item) => item.id === saveId ? { ...item, ignoredScoutTargetIds: [...item.ignoredScoutTargetIds, player.id] } : item);
    setSaves(next);
    saveCareers(next);
    notify(`${player.name} removed from scouting reports.`);
  };
  const exportSaves = (): void => {
    const blob = new Blob([JSON.stringify(saves, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fut-simulator-saves.json';
    link.click();
    URL.revokeObjectURL(url);
  };
  const importSaves = (file: File): void => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result)) as CareerSave[];
        if (!Array.isArray(imported)) throw new Error('Invalid save file');
        setSaves(imported.map((save) => ({ ...save, ignoredScoutTargetIds: save.ignoredScoutTargetIds || [] })));
        saveCareers(imported);
        notify(`${imported.length} career saves imported.`);
      } catch {
        notify('That save file could not be imported.');
      }
    };
    reader.readAsText(file);
  };

  return <><Routes>
    <Route path="/" element={<HomePage clubs={clubs} saves={saves} manager={manager} saveName={saveName} selectedClubId={selectedClubId} onManagerChange={setManager} onSaveNameChange={setSaveName} onClubChange={setSelectedClubId} onCreateCareer={createSave} onOpenSave={openSave} onDeleteSave={deleteSave} onExportSaves={exportSaves} onImportSaves={importSaves} />} />
    <Route path="/career/:saveId" element={<CareerRoute saves={saves} clubs={clubs} table={clubTable} onHome={() => navigate('/')} onToast={notify} onMatchPlayed={recordMatch} onApproach={submitOffer} onLoan={submitLoan} onRenew={renewContract} onTrainingChange={updateTraining} onTacticChange={updateTactic} onHireCoach={hireCoach} onToggleStarter={updateStartingXI} onFormationChange={updateFormation} onPromoteYouth={promoteYouth} onRespond={respondToOffer} onAdvance={advanceDay} onCupAdvance={advanceCup} onEconomyChange={updateEconomy} onUpgradeStadium={upgradeStadium} onAssignScout={assignScout} onHireScout={hireScout} onFireScout={fireScout} onIgnoreScoutTarget={ignoreScoutTarget} />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>{toast && <div className="toast">{toast}</div>}</>;
}

interface CareerRouteProps { saves: CareerSave[]; clubs: typeof clubs; table: LeagueRow[]; onHome: () => void; onToast: (message: string) => void; onMatchPlayed: (saveId: string, result: MatchResult) => void; onApproach: (saveId: string, player: Player) => void; onLoan: (saveId: string, player: Player) => void; onRenew: (saveId: string, player: Player) => void; onTrainingChange: (saveId: string, intensity: TrainingIntensity) => void; onTacticChange: (saveId: string, tactic: TacticalStyle) => void; onHireCoach: (saveId: string, coach: import('./types').Coach) => void; onToggleStarter: (saveId: string, player: Player) => void; onFormationChange: (saveId: string, formation: Formation) => void; onPromoteYouth: (saveId: string, player: YouthPlayer) => void; onRespond: (saveId: string, offer: TransferOffer, status: TransferOffer['status']) => void; onAdvance: (saveId: string) => void; onCupAdvance: (saveId: string) => void; onEconomyChange: (saveId: string, economy: ClubEconomy) => void; onUpgradeStadium: (saveId: string) => void; onAssignScout: (saveId: string, scoutId: string, league: string) => void; onHireScout: (saveId: string, scout: Scout) => void; onFireScout: (saveId: string, scoutId: string) => void; onIgnoreScoutTarget: (saveId: string, player: Player) => void }
function CareerRoute({ saves, clubs: availableClubs, table, onHome, onToast, onMatchPlayed, onApproach, onLoan, onRenew, onTrainingChange, onTacticChange, onHireCoach, onToggleStarter, onFormationChange, onPromoteYouth, onRespond, onAdvance, onCupAdvance, onEconomyChange, onUpgradeStadium, onAssignScout, onHireScout, onFireScout, onIgnoreScoutTarget }: CareerRouteProps): JSX.Element {
  const { saveId } = useParams<{ saveId: string }>();
  const save = saves.find((item) => item.id === saveId) || null;
  if (!save) return <Navigate to="/" replace />;
  const careerClubs = availableClubs.map((item) => ({ ...item, level: save.clubLevels?.[item.id] ?? item.level }));
  const club = careerClubs.find((item) => item.id === save.clubId) || careerClubs[0];
  return <DashboardPage club={club} manager={save.manager} save={save} table={save.leagueTable || table} clubs={careerClubs} onHome={onHome} onToast={onToast} onMatchPlayed={(result) => onMatchPlayed(save.id, result)} onApproach={(player) => onApproach(save.id, player)} onLoan={(player) => onLoan(save.id, player)} onRenew={(player) => onRenew(save.id, player)} onTrainingChange={(intensity) => onTrainingChange(save.id, intensity)} onTacticChange={(tactic) => onTacticChange(save.id, tactic)} onHireCoach={(coach) => onHireCoach(save.id, coach)} onToggleStarter={(player) => onToggleStarter(save.id, player)} onFormationChange={(formation) => onFormationChange(save.id, formation)} onPromoteYouth={(player) => onPromoteYouth(save.id, player)} onRespond={(offer, status) => onRespond(save.id, offer, status)} onAdvance={() => onAdvance(save.id)} onCupAdvance={() => onCupAdvance(save.id)} onEconomyChange={(economy) => onEconomyChange(save.id, economy)} onUpgradeStadium={() => onUpgradeStadium(save.id)} onAssignScout={(scoutId, league) => onAssignScout(save.id, scoutId, league)} onHireScout={(scout) => onHireScout(save.id, scout)} onFireScout={(scoutId) => onFireScout(save.id, scoutId)} onIgnoreScoutTarget={(player) => onIgnoreScoutTarget(save.id, player)} />;
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>);
