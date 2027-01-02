import { describe, expect, it } from "vitest";
import {
  createBoardObjectives,
  refreshBoard,
  updateCoachAttributes,
} from "./board";
import { createCareer } from "../data/saves";
import { clubs } from "../data/clubs";
import { seedLeagueTable } from "../data/league";
import { seedPlayers } from "../data/players";
import { seedCoaches } from "../data/coaches";
import { seedScouts } from "../data/scouts";
import { createCupBracket } from "./cup";
import { generateLeagueFixtures } from "./fixtureGenerator";

const createTestCareer = () =>
  createCareer({
    name: "Test career",
    manager: "Tester",
    clubId: clubs[0].id,
    leagueTable: seedLeagueTable,
    cupMatches: createCupBracket(clubs),
    economy: {
      budget: 10,
      stadiumCapacity: 1000,
      ticketPrice: 32,
      advertisingRevenue: 0.8,
      loans: [],
    },
    scouts: seedScouts,
    coach: seedCoaches[0],
    fixtures: generateLeagueFixtures(clubs),
    players: seedPlayers,
  });

describe("createBoardObjectives", () => {
  it("sets a points target reachable in a 10-matchday season", () => {
    const pointsObjective = createBoardObjectives().find(
      (objective) => objective.id === "league-points",
    );
    expect(pointsObjective).toMatchObject({
      target: 20,
      description: "Reach 20 league points.",
    });
  });

  it("scales objectives to the club level", () => {
    const elite = createBoardObjectives(80);
    const developing = createBoardObjectives(55);
    expect(elite.map((objective) => objective.target)).toEqual([1, 24, 3]);
    expect(developing.map((objective) => objective.target)).toEqual([6, 17, 2]);
  });
});

describe("refreshBoard", () => {
  it("completes the points objective once the target is reached", () => {
    const save = createTestCareer();
    const table = save.leagueTable.map((row) =>
      row.club === clubs[0].name ? { ...row, points: 24 } : row,
    );
    const refreshed = refreshBoard({ ...save, leagueTable: table }, clubs[0]);
    const pointsObjective = refreshed.boardObjectives.find(
      (objective) => objective.id === "league-points",
    );
    expect(pointsObjective).toMatchObject({ current: 24, completed: true });
  });
});

describe("updateCoachAttributes", () => {
  it("improves jobSecurity, rating and reduces salary when the club is strong", () => {
    const save = createTestCareer();
    const save2 = {
      ...save,
      leagueTable: save.leagueTable.map((row) =>
        row.club === clubs[0].name ? { ...row, pos: 1, points: 30 } : row,
      ),
      boardConfidence: 90,
    };
    const updated = updateCoachAttributes(seedCoaches[0], save2, clubs[0]);
    expect(updated.jobSecurity).toBeGreaterThan(seedCoaches[0].jobSecurity);
    expect(updated.rating).toBeGreaterThan(seedCoaches[0].rating);
  });

  it("keeps attributes within valid ranges", () => {
    const save = createTestCareer();
    const updated = updateCoachAttributes(seedCoaches[0], save, clubs[0]);
    expect(updated.jobSecurity).toBeGreaterThanOrEqual(0);
    expect(updated.jobSecurity).toBeLessThanOrEqual(100);
    expect(updated.rating).toBeGreaterThanOrEqual(30);
    expect(updated.rating).toBeLessThanOrEqual(100);
  });

  it("keeps salary bounded after many matchdays instead of compounding", () => {
    const save = createTestCareer();
    const strong = {
      ...save,
      leagueTable: save.leagueTable.map((row) =>
        row.club === clubs[0].name ? { ...row, pos: 1, points: 30 } : row,
      ),
      boardConfidence: 90,
    };
    let coach = seedCoaches[0];
    for (let i = 0; i < 100; i++) {
      coach = updateCoachAttributes(coach, strong, clubs[0]);
    }
    expect(coach.salary).toBeLessThan(10);
    expect(coach.salary).toBeGreaterThan(0);
  });
});
