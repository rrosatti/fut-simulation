import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import './styles.css';
import { clubs } from './data/clubs';
import { createCareer, listSaves, saveCareers } from './data/saves';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import type { CareerSave, LeagueRow } from './types';

const seedRows: Array<[string, number, number, number, number, number, number]> = [
  ['Northbridge FC', 12, 9, 2, 1, 29, 27], ['Lakeside Athletic', 12, 8, 2, 2, 26, 19], ['Redmont United', 12, 6, 3, 3, 21, 12], ['Oakvale Rovers', 12, 5, 2, 5, 17, -1], ['Harbor Town', 12, 3, 2, 7, 11, -9], ['Verdant City', 12, 1, 1, 10, 4, -18]
];
const seedTable: LeagueRow[] = seedRows.map(([club, played, won, drawn, lost, points, gd], pos): LeagueRow => ({ pos: pos + 1, club, played, won, drawn, lost, points, gd }));

function App(): JSX.Element {
  const [saves, setSaves] = useState<CareerSave[]>(listSaves);
  const [manager, setManager] = useState<string>('');
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0].id);
  const [saveName, setSaveName] = useState<string>('');
  const [toast, setToast] = useState<string>('');
  const club = clubs.find((item) => item.id === selectedClubId) || clubs[0];
  const clubTable = useMemo(() => seedTable.map((row) => row.club === club.name ? { ...row, club: club.name } : row), [club.name]);
  const navigate = useNavigate();

  const notify = (message: string): void => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const createSave = (): void => {
    if (!manager.trim() || !saveName.trim()) return notify('Add your manager name and a save name first.');
    const item = createCareer({ name: saveName, manager, clubId: club.id });
    const next = [item, ...saves];
    setSaves(next);
    saveCareers(next);
    navigate(`/career/${item.id}`);
  };
  const openSave = (item: CareerSave): void => { setSelectedClubId(item.clubId); navigate(`/career/${item.id}`); };

  return <><Routes>
    <Route path="/" element={<HomePage clubs={clubs} saves={saves} manager={manager} saveName={saveName} selectedClubId={selectedClubId} onManagerChange={setManager} onSaveNameChange={setSaveName} onClubChange={setSelectedClubId} onCreateCareer={createSave} onOpenSave={openSave} />} />
    <Route path="/career/:saveId" element={<CareerRoute saves={saves} clubs={clubs} table={clubTable} onHome={() => navigate('/')} onToast={notify} />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>{toast && <div className="toast">{toast}</div>}</>;
}

interface CareerRouteProps { saves: CareerSave[]; clubs: typeof clubs; table: LeagueRow[]; onHome: () => void; onToast: (message: string) => void }
function CareerRoute({ saves, clubs: availableClubs, table, onHome, onToast }: CareerRouteProps): JSX.Element {
  const { saveId } = useParams<{ saveId: string }>();
  const save = saves.find((item) => item.id === saveId) || null;
  if (!save) return <Navigate to="/" replace />;
  const club = availableClubs.find((item) => item.id === save.clubId) || availableClubs[0];
  return <DashboardPage club={club} manager={save.manager} save={save} table={table} clubs={availableClubs} onHome={onHome} onToast={onToast} />;
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>);
