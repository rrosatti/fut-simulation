import { describe, expect, it } from "vitest";
import {
  getTeamStrength,
  mergeMatchSegments,
  simulateMatch,
  simulateMatchSegment,
} from "./matchSimulation";
import { FORMATION_SLOTS } from "./formations";
import { createTestPlayer } from "../testing/factories";
import type { Club, MatchSegment, Player } from "../types";

const home: Club = {
  id: "home",
  name: "Home FC",
  country: "England",
  division: 1,
  level: 70,
  color: "#fff",
  stadium: "Home Park",
  capacity: 1000,
  budget: 10,
  short: "HOM",
};
const away: Club = {
  id: "away",
  name: "Away FC",
  country: "England",
  division: 1,
  level: 68,
  color: "#fff",
  stadium: "Away Park",
  capacity: 1000,
  budget: 10,
  short: "AWY",
};
const players: Player[] = [];

describe("simulateMatchSegment", () => {
  it("records fouls for active players without issuing automatic cards or pausing play", () => {
    const lineup = [
      createTestPlayer("defender", home.id, "CB", 75),
      createTestPlayer("winger", away.id, "WG", 74),
    ];
    const half = simulateMatchSegment(
      home,
      away,
      lineup,
      0,
      45,
      "Balanced",
      "Balanced",
      true,
      () => 0.5,
    );
    const fouls = half.events?.filter((event) => event.type === "foul") ?? [];
    expect(fouls.length).toBeGreaterThan(0);
    for (const event of fouls) {
      expect(event.playerId).toBe(
        event.side === "home" ? "defender" : "winger",
      );
    }
    expect(half.endMinute).toBe(45);
    expect(
      half.homeYellowCards +
        half.awayYellowCards +
        half.homeRedCards +
        half.awayRedCards,
    ).toBe(0);
    expect(
      mergeMatchSegments(home, away, [half]).events?.filter(
        (event) => event.type === "foul",
      ),
    ).toEqual(fouls);
  });

  it("creates a segment with scaled match data", () => {
    const segment = simulateMatchSegment(home, away, players, 60, 75);
    expect(segment).toMatchObject({
      homeClub: "Home FC",
      awayClub: "Away FC",
      startMinute: 60,
      endMinute: 75,
    });
    expect(segment.homeGoals).toBeGreaterThanOrEqual(0);
    expect(segment.awayGoals).toBeGreaterThanOrEqual(0);
    expect(segment.homeShots).toBeGreaterThanOrEqual(1);
    expect(segment.awayShots).toBeGreaterThanOrEqual(1);
    expect(segment.homePossession).toBeGreaterThanOrEqual(30);
    expect(segment.homePossession).toBeLessThanOrEqual(70);
  });

  it("records event totals that match the segment summary", () => {
    const segment = simulateMatchSegment(home, away, players, 0, 45);
    const events = segment.events || [];

    expect(
      events.every((event) => event.minute >= 0 && event.minute <= 45),
    ).toBe(true);
    expect(events.map((event) => event.minute)).toEqual(
      [...events.map((event) => event.minute)].sort(
        (first, second) => first - second,
      ),
    );
    expect(segment.homeGoals).toBe(
      events.filter((event) => event.type === "goal" && event.side === "home")
        .length,
    );
    expect(segment.awayGoals).toBe(
      events.filter((event) => event.type === "goal" && event.side === "away")
        .length,
    );
    expect(segment.homeYellowCards).toBe(
      events.filter(
        (event) => event.type === "yellow-card" && event.side === "home",
      ).length,
    );
    expect(segment.awayYellowCards).toBe(
      events.filter(
        (event) => event.type === "yellow-card" && event.side === "away",
      ).length,
    );
    expect(segment.homeRedCards).toBe(
      events.filter(
        (event) => event.type === "red-card" && event.side === "home",
      ).length,
    );
    expect(segment.awayRedCards).toBe(
      events.filter(
        (event) => event.type === "red-card" && event.side === "away",
      ).length,
    );
  });

  it("stops the segment at the first red card when requested", () => {
    const segment = simulateMatchSegment(
      home,
      away,
      players,
      0,
      45,
      "Balanced",
      "Balanced",
      true,
      () => 0,
    );
    const events = segment.events || [];

    expect(segment.stoppedOnRedCard).toBe(true);
    expect(segment.endMinute).toBe(1);
    expect(segment.homeRedCards).toBe(1);
    expect(segment.awayRedCards).toBe(0);
    expect(events[events.length - 1]).toMatchObject({
      type: "red-card",
      side: "home",
      minute: 1,
    });
    expect(events.every((event) => event.minute <= segment.endMinute)).toBe(
      true,
    );
  });

  it("continues to the requested minute when no red card occurs", () => {
    const segment = simulateMatchSegment(
      home,
      away,
      players,
      0,
      45,
      "Balanced",
      "Balanced",
      true,
      () => 0.99,
    );

    expect(segment.stoppedOnRedCard).toBe(false);
    expect(segment.endMinute).toBe(45);
    expect(segment.homeRedCards).toBe(0);
    expect(segment.awayRedCards).toBe(0);
  });

  it("credits goals to scorers and assists without using goalkeepers", () => {
    const eventPlayers = [
      createTestPlayer("home-goalkeeper", "home", "GK", 99),
      createTestPlayer("home-forward", "home", "FW", 90),
      createTestPlayer("home-winger", "home", "WG", 80),
      createTestPlayer("away-goalkeeper", "away", "GK", 99),
      createTestPlayer("away-forward", "away", "FW", 90),
    ];
    const segment = simulateMatchSegment(
      home,
      away,
      eventPlayers,
      0,
      45,
      "Balanced",
      "Balanced",
      false,
      () => 0,
    );
    const homeGoals = (segment.events || []).filter(
      (event) => event.type === "goal" && event.side === "home",
    );

    expect(homeGoals.length).toBeGreaterThan(0);
    expect(homeGoals.every((event) => event.playerId === "home-forward")).toBe(
      true,
    );
    expect(
      homeGoals.every((event) => event.assistPlayerId === "home-winger"),
    ).toBe(true);
  });
});

describe("getTeamStrength", () => {
  const squad = FORMATION_SLOTS["4-3-3"].map((slot, index) =>
    createTestPlayer(`home-${index}`, "home", slot.position, 80),
  );
  const naturalLineup = {
    formation: "4-3-3" as const,
    playerIds: squad.map((player) => player.id),
  };
  const outOfPositionLineup = {
    ...naturalLineup,
    playerIds: [
      squad[0].id,
      ...squad.slice(2).map((player) => player.id),
      squad[1].id,
    ],
  };

  it("rates an exact-fit lineup higher than the same players out of position", () => {
    const naturalStrength = getTeamStrength(home, squad, naturalLineup);
    const outOfPositionStrength = getTeamStrength(
      home,
      squad,
      outOfPositionLineup,
    );
    expect(naturalStrength).toBeGreaterThan(outOfPositionStrength);
  });

  it("reduces strength while a player is dismissed", () => {
    const fullStrength = getTeamStrength(home, squad, naturalLineup);
    const dismissedStrength = getTeamStrength(home, squad, {
      ...naturalLineup,
      removedPlayerIds: [squad[5].id],
    });
    expect(dismissedStrength).toBeLessThan(fullStrength);
  });
});

describe("mergeMatchSegments", () => {
  it("combines segment totals and weights possession by minutes played", () => {
    const segments: MatchSegment[] = [
      {
        homeClub: "Home FC",
        awayClub: "Away FC",
        startMinute: 0,
        endMinute: 60,
        homeGoals: 1,
        awayGoals: 0,
        homeShots: 6,
        awayShots: 4,
        homePossession: 60,
        homeYellowCards: 1,
        awayYellowCards: 0,
        homeRedCards: 0,
        awayRedCards: 0,
      },
      {
        homeClub: "Home FC",
        awayClub: "Away FC",
        startMinute: 60,
        endMinute: 90,
        homeGoals: 0,
        awayGoals: 2,
        homeShots: 2,
        awayShots: 5,
        homePossession: 40,
        homeYellowCards: 0,
        awayYellowCards: 1,
        homeRedCards: 0,
        awayRedCards: 0,
      },
    ];
    const result = mergeMatchSegments(home, away, segments);
    expect(result).toMatchObject({
      homeGoals: 1,
      awayGoals: 2,
      homeShots: 8,
      awayShots: 9,
      homeYellowCards: 1,
      awayYellowCards: 1,
    });
    expect(result.possession).toEqual([53, 47]);
    expect(result.segments).toEqual(segments);
  });

  it("flattens segment events into the match result", () => {
    const segments: MatchSegment[] = [
      {
        homeClub: "Home FC",
        awayClub: "Away FC",
        startMinute: 0,
        endMinute: 45,
        homeGoals: 1,
        awayGoals: 0,
        homeShots: 4,
        awayShots: 2,
        homePossession: 55,
        homeYellowCards: 1,
        awayYellowCards: 0,
        homeRedCards: 0,
        awayRedCards: 0,
        events: [
          {
            id: "event-1",
            minute: 12,
            type: "goal",
            side: "home",
            clubId: "home",
            clubName: "Home FC",
            homeScore: 1,
            awayScore: 0,
          },
        ],
      },
      {
        homeClub: "Home FC",
        awayClub: "Away FC",
        startMinute: 45,
        endMinute: 90,
        homeGoals: 0,
        awayGoals: 1,
        homeShots: 2,
        awayShots: 5,
        homePossession: 50,
        homeYellowCards: 0,
        awayYellowCards: 1,
        homeRedCards: 0,
        awayRedCards: 0,
        events: [
          {
            id: "event-2",
            minute: 67,
            type: "yellow-card",
            side: "away",
            clubId: "away",
            clubName: "Away FC",
            homeScore: 1,
            awayScore: 1,
          },
        ],
      },
    ];

    expect(
      mergeMatchSegments(home, away, segments).events?.map((event) => event.id),
    ).toEqual(["event-1", "event-2"]);
  });
});

describe("simulateMatch", () => {
  it("returns a ninety-minute segment with the final result", () => {
    const result = simulateMatch(home, away, players);
    expect(result.homeClub).toBe("Home FC");
    expect(result.awayClub).toBe("Away FC");
    expect(result.segments).toHaveLength(1);
    expect(result.segments?.[0]).toMatchObject({
      startMinute: 0,
      endMinute: 90,
    });
  });

  it("spreads goals across attackers and never attributes events to goalkeepers", () => {
    const squad = [
      createTestPlayer("home-gk", "home", "GK", 99),
      createTestPlayer("home-fw", "home", "FW", 88),
      createTestPlayer("home-wg", "home", "WG", 86),
      createTestPlayer("home-md", "home", "MD", 80),
      createTestPlayer("away-gk", "away", "GK", 99),
      createTestPlayer("away-fw", "away", "FW", 88),
      createTestPlayer("away-wg", "away", "WG", 86),
    ];
    const scorers = new Set<string>();
    let goals = 0;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const result = simulateMatch(home, away, squad);
      for (const event of result.events || []) {
        expect(event.playerId).not.toBe("home-gk");
        expect(event.playerId).not.toBe("away-gk");
        expect(event.assistPlayerId).not.toBe("home-gk");
        expect(event.assistPlayerId).not.toBe("away-gk");
        if (event.type === "goal" && event.playerId) {
          goals += 1;
          scorers.add(event.playerId);
        }
      }
    }
    expect(goals).toBeGreaterThan(10);
    expect(scorers.size).toBeGreaterThan(1);
  });
});
