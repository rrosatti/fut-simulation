import { describe, expect, it } from "vitest";
import { applyMatchToTable } from "./leagueTable";
import type { LeagueRow, MatchResult } from "../types";

const seedTable: LeagueRow[] = [
  {
    pos: 1,
    club: "Northbridge FC",
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    points: 0,
    gd: 0,
  },
  {
    pos: 2,
    club: "Lakeside Athletic",
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    points: 0,
    gd: 0,
  },
];

const result = (homeGoals: number, awayGoals: number): MatchResult => ({
  homeClub: "Northbridge FC",
  awayClub: "Lakeside Athletic",
  homeGoals,
  awayGoals,
  homeShots: 0,
  awayShots: 0,
  possession: [50, 50],
});

describe("applyMatchToTable", () => {
  it("awards three points for a home win", () => {
    const table = applyMatchToTable(seedTable, result(2, 0));
    const home = table.find((row) => row.club === "Northbridge FC")!;
    const away = table.find((row) => row.club === "Lakeside Athletic")!;
    expect(home).toMatchObject({
      played: 1,
      won: 1,
      drawn: 0,
      lost: 0,
      points: 3,
      gd: 2,
      pos: 1,
    });
    expect(away).toMatchObject({
      played: 1,
      won: 0,
      drawn: 0,
      lost: 1,
      points: 0,
      gd: -2,
      pos: 2,
    });
  });

  it("awards three points for an away win", () => {
    const table = applyMatchToTable(seedTable, result(1, 3));
    const home = table.find((row) => row.club === "Northbridge FC")!;
    const away = table.find((row) => row.club === "Lakeside Athletic")!;
    expect(home).toMatchObject({ lost: 1, points: 0, gd: -2 });
    expect(away).toMatchObject({ won: 1, points: 3, gd: 2, pos: 1 });
  });

  it("awards one point each for a draw", () => {
    const table = applyMatchToTable(seedTable, result(1, 1));
    const home = table.find((row) => row.club === "Northbridge FC")!;
    const away = table.find((row) => row.club === "Lakeside Athletic")!;
    expect(home).toMatchObject({ drawn: 1, points: 1, gd: 0 });
    expect(away).toMatchObject({ drawn: 1, points: 1, gd: 0 });
  });

  it("orders tied clubs by goal difference", () => {
    const table = applyMatchToTable(seedTable, result(5, 0));
    expect(table[0].club).toBe("Northbridge FC");
    expect(table[1].club).toBe("Lakeside Athletic");
  });
});
