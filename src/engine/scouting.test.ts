import { describe, expect, it } from "vitest";
import { clubs } from "../data/clubs";
import { createTestPlayer } from "../testing/factories";
import type { Scout } from "../types";
import {
  clubLeague,
  normalizeScoutLeague,
  scoutReach,
  scoutRecommendations,
  scoutingLeagues,
} from "./scouting";

// Original 6 England clubs
const northbridge = clubs[0];
const lakeside = clubs[1];
const redmont = clubs[2];
const oakvale = clubs[3];
const harbor = clubs[4];

// Full set: 8 countries × 2 divisions = 16 leagues
const divisionOne = clubLeague(northbridge);
const divisionTwo = clubLeague(oakvale);

const scout: Scout = {
  id: "scout-1",
  name: "Test Scout",
  level: 4,
  assignedLeague: divisionOne,
  salary: 0.2,
};

describe("scoutingLeagues", () => {
  it("derives unique leagues from the clubs in the world", () => {
    // 8 countries × 2 divisions = 16 leagues
    expect(scoutingLeagues(clubs).length).toBe(16);
    // England should still be among them
    expect(scoutingLeagues(clubs)).toContain(divisionOne);
    expect(scoutingLeagues(clubs)).toContain(divisionTwo);
  });

  it("reflects division changes after promotion or relegation", () => {
    // Promote all clubs to division 1 - one league per country (8 countries)
    const promoted = clubs.map((club) => ({ ...club, division: 1 }));
    expect(scoutingLeagues(promoted).length).toBe(8);
    expect(scoutingLeagues(promoted)).toContain(divisionOne);
  });

  it("maps legacy country assignments into a playable league", () => {
    // England maps to England Div 1
    expect(normalizeScoutLeague("England", clubs)).toBe(divisionOne);
    // All 8 countries map to their Division 1
    expect(normalizeScoutLeague("Spain", clubs)).toBe("Spain · Division 1");
    expect(normalizeScoutLeague("France", clubs)).toBe("France · Division 1");
    expect(normalizeScoutLeague("Germany", clubs)).toBe("Germany · Division 1");
    expect(normalizeScoutLeague("Italy", clubs)).toBe("Italy · Division 1");
    expect(normalizeScoutLeague("Netherlands", clubs)).toBe(
      "Netherlands · Division 1",
    );
    expect(normalizeScoutLeague("Brazil", clubs)).toBe("Brazil · Division 1");
    expect(normalizeScoutLeague("Portugal", clubs)).toBe(
      "Portugal · Division 1",
    );
    // Legacy divisionTwo still maps correctly
    expect(normalizeScoutLeague(divisionTwo, clubs)).toBe(divisionTwo);
  });
});

describe("scoutRecommendations", () => {
  it("only recommends players from the scout assigned league", () => {
    const players = [
      createTestPlayer("div1", lakeside.id, "FW", 74),
      createTestPlayer("div2", oakvale.id, "FW", 80),
    ];

    const result = scoutRecommendations(
      [scout],
      players,
      clubs,
      northbridge,
      [],
    );

    expect(result.map((item) => item.player.id)).toEqual(["div1"]);
    expect(result[0].club?.id).toBe(lakeside.id);
  });

  it("respects scout level reach and reports from another scout league separately", () => {
    const lowScout: Scout = {
      ...scout,
      id: "scout-2",
      level: 3,
      assignedLeague: divisionTwo,
    };
    const players = [
      createTestPlayer("too-good", oakvale.id, "FW", scoutReach(3) + 1),
      createTestPlayer("within-reach", harbor.id, "MD", scoutReach(3)),
    ];

    const result = scoutRecommendations(
      [lowScout],
      players,
      clubs,
      northbridge,
      [],
    );

    expect(result.map((item) => item.player.id)).toEqual(["within-reach"]);
  });

  it("excludes the managed club and ignored targets, ranking by level then value", () => {
    const players = [
      createTestPlayer("own", northbridge.id, "FW", 90),
      createTestPlayer("ignored", lakeside.id, "FW", 88),
      createTestPlayer("expensive", redmont.id, "FW", 72, { marketValue: 30 }),
      createTestPlayer("bargain", lakeside.id, "MD", 72, { marketValue: 12 }),
      createTestPlayer("best", lakeside.id, "CB", 76, { marketValue: 25 }),
    ];

    const result = scoutRecommendations([scout], players, clubs, northbridge, [
      "ignored",
    ]);

    expect(result.map((item) => item.player.id)).toEqual([
      "best",
      "bargain",
      "expensive",
    ]);
  });

  it("limits each scout to a level-based shortlist", () => {
    const players = Array.from({ length: 10 }, (_, index) =>
      createTestPlayer(`target-${index}`, lakeside.id, "FW", 70 + index),
    );

    expect(
      scoutRecommendations([scout], players, clubs, northbridge, []),
    ).toHaveLength(scout.level);
  });
});
