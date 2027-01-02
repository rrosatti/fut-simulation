import {
  ArrowRight,
  CalendarDays,
  Save,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { ClubBadge } from "../components/ClubBadge";
import type { CareerSave, Club } from "../types";
import { useState } from "react";
import "../save-tools.css";

interface HomePageProps {
  clubs: Club[];
  saves: CareerSave[];
  manager: string;
  saveName: string;
  selectedClubId: string;
  onManagerChange: (value: string) => void;
  onSaveNameChange: (value: string) => void;
  onClubChange: (value: string) => void;
  onCountryChange: (value: string) => void;
  onCreateCareer: () => void;
  onOpenSave: (save: CareerSave) => void;
  onDeleteSave: (saveId: string) => void;
  onExportSaves: () => void;
  onImportSaves: (file: File) => void;
}

export function HomePage({
  clubs,
  saves,
  manager,
  saveName,
  selectedClubId,
  onManagerChange,
  onSaveNameChange,
  onClubChange,
  onCountryChange,
  onCreateCareer,
  onOpenSave,
  onDeleteSave,
  onExportSaves,
  onImportSaves,
}: HomePageProps): JSX.Element {
  const countries = [...new Set(clubs.map((c) => c.country))].sort();
  const [selectedCountry, setSelectedCountry] = useState("all");
  const filteredClubs =
    selectedCountry === "all"
      ? clubs
      : clubs.filter((item) => item.country === selectedCountry);
  const club =
    filteredClubs.find((item) => item.id === selectedClubId) || clubs[0];
  const saveTime = (value: string): string =>
    new Date(value).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  return (
    <main className="app-shell">
      <div className="grain" />
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">F</span>
          <span>
            FUT <em>SIMULATOR</em>
          </span>
        </div>
        <div className="topbar-note">
          CAREER MODE <span>•</span> 2025/26
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">A football management story</p>
          <h1>
            Your club.
            <br />
            <span>Your decisions.</span>
          </h1>
          <p className="hero-text">
            Build a dynasty from the touchline. Every match, transfer and choice
            shapes your club's future.
          </p>
          <div className="hero-rule" />
        </div>
        <div className="stadium-art">
          <div className="sun" />
          <div className="stadium-lines" />
          <div className="pitch">
            <span />
            <span />
            <span />
          </div>
        </div>
      </section>
      <section className="landing-grid">
        <div className="panel new-game">
          <div className="panel-title">
            <span className="step">01</span>
            <div>
              <h2>Start a new career</h2>
              <p>Choose your club and set your first season in motion.</p>
            </div>
          </div>
          <div className="field-row">
            <label>
              Manager name
              <input
                value={manager}
                onChange={(event) => onManagerChange(event.target.value)}
                placeholder="e.g. Alex Morgan"
              />
            </label>
            <label>
              Save name
              <input
                value={saveName}
                onChange={(event) => onSaveNameChange(event.target.value)}
                placeholder="e.g. The Rebuild"
              />
            </label>
          </div>
          <label>
            Choose your country
            <select
              value={selectedCountry}
              onChange={(event) => {
                const country = event.target.value;
                setSelectedCountry(country);
                const firstClub =
                  country === "all"
                    ? clubs[0]
                    : clubs.find((item) => item.country === country) ||
                      clubs[0];
                onCountryChange(country);
                onClubChange(firstClub.id);
              }}
            >
              <option value="all">All countries</option>
              {countries.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
          </label>
          <label>
            Choose your club
            <select
              value={club.id}
              onChange={(event) => onClubChange(event.target.value)}
            >
              {filteredClubs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · Level {item.level} · Division {item.division}
                </option>
              ))}
            </select>
          </label>
          <div className="club-preview">
            <ClubBadge club={club} />
            <div>
              <strong>{club.name}</strong>
              <span>
                {club.country} · Division {club.division} · {club.stadium}
              </span>
            </div>
            <div className="preview-level">
              <small>CLUB LEVEL</small>
              <b>{club.level}</b>
            </div>
          </div>
          <button className="primary" onClick={onCreateCareer}>
            Begin career <ArrowRight size={17} />
          </button>
        </div>
        <div className="side-stack">
          <div className="panel load-game">
            <div className="panel-title">
              <span className="step">02</span>
              <div>
                <h2>Continue a career</h2>
                <p>Your saved worlds, ready when you are.</p>
              </div>
            </div>
            {saves.length === 0 ? (
              <div className="empty">
                <Save size={20} />
                <span>No careers saved yet.</span>
              </div>
            ) : (
              saves.map((save) => {
                const saveClub = clubs.find((item) => item.id === save.clubId);
                return (
                  <div className="save-row" key={save.id}>
                    <button
                      className="save-open"
                      onClick={() => onOpenSave(save)}
                    >
                      <ClubBadge club={saveClub} small />
                      <span>
                        <strong>{save.name}</strong>
                        <small>
                          {save.manager} · {saveClub?.name || "Unknown club"} ·
                          Saved {saveTime(save.updatedAt)}
                        </small>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                    <button
                      className="delete-save"
                      aria-label={`Delete ${save.name}`}
                      onClick={() => onDeleteSave(save.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })
            )}
            <div className="save-tools">
              <button onClick={onExportSaves}>Export saves</button>
              <label>
                Import saves
                <input
                  type="file"
                  accept="application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onImportSaves(file);
                  }}
                />
              </label>
            </div>
          </div>
          <div className="panel principles">
            <p className="eyebrow">THE SIMULATION</p>
            <div>
              <Trophy size={18} />
              <span>Every result matters</span>
            </div>
            <div>
              <Users size={18} />
              <span>Build your own identity</span>
            </div>
            <div>
              <CalendarDays size={18} />
              <span>One season at a time</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
