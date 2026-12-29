import type { Scout } from "../types";
import { clubs } from "./clubs";
import { clubLeague } from "../engine/scouting";

const divisionOne = clubLeague(clubs[0]);
const divisionTwo = clubLeague(clubs[3]);

export const seedScouts: Scout[] = [
  {
    id: "scout-001",
    name: "Mateo Alvarez",
    level: 4,
    assignedLeague: divisionOne,
    salary: 0.24,
  },
  {
    id: "scout-002",
    name: "Sofia Bennett",
    level: 3,
    assignedLeague: divisionTwo,
    salary: 0.16,
  },
];

export const scoutCandidates: Scout[] = [
  ...seedScouts,
  {
    id: "scout-003",
    name: "Lars Eriksson",
    level: 5,
    assignedLeague: divisionOne,
    salary: 0.35,
  },
  {
    id: "scout-004",
    name: "Amara Diallo",
    level: 4,
    assignedLeague: divisionTwo,
    salary: 0.22,
  },
  {
    id: "scout-005",
    name: "Rafael Souza",
    level: 3,
    assignedLeague: divisionOne,
    salary: 0.15,
  },
  {
    id: "scout-006",
    name: "Ines Carvalho",
    level: 2,
    assignedLeague: divisionTwo,
    salary: 0.08,
  },
];
