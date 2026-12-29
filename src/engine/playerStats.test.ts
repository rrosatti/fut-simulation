import { describe, expect, it } from "vitest";
import {
  applyMatchCondition,
  applyMatchDiscipline,
  applyMatchPlayerStats,
} from "./playerStats";
import type { Club, MatchEvent, MatchResult, Player } from "../types";
import { createTestPlayer } from "../testing/factories";

const clubs: Club[] = [
  {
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
  },
  {
    id: "away",
    name: "Away FC",
    country: "England",
    division: 1,
    level: 70,
    color: "#fff",
    stadium: "Away Park",
    capacity: 1000,
    budget: 10,
    short: "AWY",
  },
  {
    id: "resting",
    name: "Resting FC",
    country: "England",
    division: 1,
    level: 70,
    color: "#fff",
    stadium: "Rest Park",
    capacity: 1000,
    budget: 10,
    short: "RES",
  },
];

const player = createTestPlayer;

const createResult = (homeGoals: number, awayGoals: number): MatchResult => ({
  homeClub: "Home FC",
  awayClub: "Away FC",
  homeGoals,
  awayGoals,
  homeShots: 0,
  awayShots: 0,
  possession: [50, 50],
});

const createEvent = (
  id: string,
  type: MatchEvent["type"],
  playerId: string,
  minute = 10,
  assistPlayerId?: string,
): MatchEvent => ({
  id,
  minute,
  type,
  side: "home",
  clubId: "home",
  clubName: "Home FC",
  playerId,
  assistPlayerId,
  homeScore: 0,
  awayScore: 0,
});

describe("applyMatchPlayerStats", () => {
  it("credits the goalkeeper with appearances, minutes, clean sheets, and goals conceded", () => {
    const players = [
      player("home-gk", "home", "GK", 80),
      player("away-gk", "away", "GK", 80),
    ];
    const updated = applyMatchPlayerStats(players, [createResult(0, 2)], clubs);
    expect(
      updated.find((candidate) => candidate.id === "home-gk"),
    ).toMatchObject({
      appearances: 1,
      minutesPlayed: 90,
      cleanSheets: 0,
      goalsConceded: 2,
    });
    expect(
      updated.find((candidate) => candidate.id === "away-gk"),
    ).toMatchObject({
      appearances: 1,
      minutesPlayed: 90,
      cleanSheets: 1,
      goalsConceded: 0,
    });
  });

  it("never gives goalkeepers goals or assists", () => {
    const players = [
      player("home-gk", "home", "GK", 80),
      player("home-fw", "home", "FW", 90),
    ];
    const updated = applyMatchPlayerStats(players, [createResult(3, 0)], clubs);
    const goalkeeper = updated.find((candidate) => candidate.id === "home-gk")!;
    expect(goalkeeper.goals).toBe(0);
    expect(goalkeeper.assists).toBe(0);
  });

  it("credits outfield scorers and assisters", () => {
    const players = [
      player("home-fw", "home", "FW", 90),
      player("home-wg", "home", "WG", 85),
      player("away-fw", "away", "FW", 90),
    ];
    const updated = applyMatchPlayerStats(players, [createResult(2, 1)], clubs);
    expect(updated.find((candidate) => candidate.id === "home-fw")?.goals).toBe(
      2,
    );
    expect(
      updated.find((candidate) => candidate.id === "home-fw")?.assists,
    ).toBe(0);
    expect(
      updated.find((candidate) => candidate.id === "home-wg")?.assists,
    ).toBe(2);
    expect(updated.find((candidate) => candidate.id === "away-fw")?.goals).toBe(
      1,
    );
  });

  it("credits appearances and minutes to the effective XI only", () => {
    const players = [
      player("xi-fw", "home", "FW", 90),
      player("bench-fw", "home", "FW", 85),
    ];
    const updated = applyMatchPlayerStats(
      players,
      [createResult(1, 0)],
      clubs,
      { home: ["xi-fw"] },
    );
    expect(updated.find((candidate) => candidate.id === "xi-fw")).toMatchObject(
      { appearances: 1, minutesPlayed: 90, goals: 1 },
    );
    expect(
      updated.find((candidate) => candidate.id === "bench-fw"),
    ).toMatchObject({ appearances: 0, minutesPlayed: 0, goals: 0 });
  });

  it("auto-picks the best eleven available players for AI clubs", () => {
    const roster = Array.from(
      { length: 13 },
      (_, index): Player =>
        player(`home-${50 + index}`, "home", "MD", 50 + index),
    );
    const updated = applyMatchPlayerStats(roster, [createResult(1, 0)], clubs);
    expect(
      updated.find((candidate) => candidate.id === "home-62")?.appearances,
    ).toBe(1);
    expect(
      updated.find((candidate) => candidate.id === "home-52")?.appearances,
    ).toBe(1);
    expect(
      updated.find((candidate) => candidate.id === "home-51")?.appearances,
    ).toBe(0);
    expect(
      updated.find((candidate) => candidate.id === "home-50")?.appearances,
    ).toBe(0);
  });

  it("uses the provided effective XI map for participants", () => {
    const players = [
      player("fit", "home", "MD", 80),
      player("reserve", "home", "MD", 80),
    ];
    const updated = applyMatchPlayerStats(
      players,
      [createResult(0, 0)],
      clubs,
      { home: ["fit"] },
    );
    expect(
      updated.find((candidate) => candidate.id === "fit")?.appearances,
    ).toBe(1);
    expect(
      updated.find((candidate) => candidate.id === "reserve")?.appearances,
    ).toBe(0);
  });

  it("gives goalkeeper stats to the highest-rated participating keeper only", () => {
    const players = [
      player("gk-70", "home", "GK", 70),
      player("gk-85", "home", "GK", 85),
    ];
    const updated = applyMatchPlayerStats(
      players,
      [createResult(0, 2)],
      clubs,
      { home: ["gk-70", "gk-85"] },
    );
    expect(updated.find((candidate) => candidate.id === "gk-70")).toMatchObject(
      { appearances: 1, goalsConceded: 0, cleanSheets: 0 },
    );
    expect(updated.find((candidate) => candidate.id === "gk-85")).toMatchObject(
      { appearances: 1, goalsConceded: 2, cleanSheets: 0 },
    );
  });

  it("does not credit bench players with goals", () => {
    const players = [
      player("xi-fw", "home", "FW", 70),
      player("bench-fw", "home", "FW", 99),
    ];
    const updated = applyMatchPlayerStats(
      players,
      [createResult(2, 0)],
      clubs,
      { home: ["xi-fw"] },
    );
    expect(updated.find((candidate) => candidate.id === "xi-fw")?.goals).toBe(
      2,
    );
    expect(
      updated.find((candidate) => candidate.id === "bench-fw")?.goals,
    ).toBe(0);
  });

  it("splits appearance minutes when a substitute replaces a starter", () => {
    const players = [
      player("starter-fw", "home", "FW", 80),
      player("sub-fw", "home", "FW", 75),
    ];
    const result: MatchResult = {
      ...createResult(0, 0),
      substitutions: [
        {
          clubId: "home",
          outgoingPlayerId: "starter-fw",
          incomingPlayerId: "sub-fw",
          minute: 60,
        },
      ],
      segments: [
        {
          homeClub: "Home FC",
          awayClub: "Away FC",
          startMinute: 0,
          endMinute: 60,
          homeGoals: 0,
          awayGoals: 0,
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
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
          awayGoals: 0,
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
          awayYellowCards: 0,
          homeRedCards: 0,
          awayRedCards: 0,
        },
      ],
    };
    const updated = applyMatchPlayerStats(players, [result], clubs, {
      home: ["starter-fw"],
    });
    expect(
      updated.find((candidate) => candidate.id === "starter-fw"),
    ).toMatchObject({ appearances: 1, minutesPlayed: 60 });
    expect(
      updated.find((candidate) => candidate.id === "sub-fw"),
    ).toMatchObject({ appearances: 1, minutesPlayed: 30 });
  });

  it("credits goals from each segment to the players on the pitch", () => {
    const players = [
      player("starter-fw", "home", "FW", 80),
      player("sub-fw", "home", "FW", 99),
    ];
    const result: MatchResult = {
      ...createResult(2, 0),
      substitutions: [
        {
          clubId: "home",
          outgoingPlayerId: "starter-fw",
          incomingPlayerId: "sub-fw",
          minute: 60,
        },
      ],
      segments: [
        {
          homeClub: "Home FC",
          awayClub: "Away FC",
          startMinute: 0,
          endMinute: 60,
          homeGoals: 1,
          awayGoals: 0,
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
          awayYellowCards: 0,
          homeRedCards: 0,
          awayRedCards: 0,
        },
        {
          homeClub: "Home FC",
          awayClub: "Away FC",
          startMinute: 60,
          endMinute: 90,
          homeGoals: 1,
          awayGoals: 0,
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
          awayYellowCards: 0,
          homeRedCards: 0,
          awayRedCards: 0,
        },
      ],
    };
    const updated = applyMatchPlayerStats(players, [result], clubs, {
      home: ["starter-fw"],
    });
    expect(
      updated.find((candidate) => candidate.id === "starter-fw")?.goals,
    ).toBe(1);
    expect(updated.find((candidate) => candidate.id === "sub-fw")?.goals).toBe(
      1,
    );
  });

  it("gives goalkeeper substitution minutes and goals conceded by segment", () => {
    const players = [
      player("starter-gk", "home", "GK", 80),
      player("sub-gk", "home", "GK", 75),
    ];
    const result: MatchResult = {
      ...createResult(0, 3),
      substitutions: [
        {
          clubId: "home",
          outgoingPlayerId: "starter-gk",
          incomingPlayerId: "sub-gk",
          minute: 60,
        },
      ],
      segments: [
        {
          homeClub: "Home FC",
          awayClub: "Away FC",
          startMinute: 0,
          endMinute: 60,
          homeGoals: 0,
          awayGoals: 1,
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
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
          homeShots: 0,
          awayShots: 0,
          homePossession: 50,
          homeYellowCards: 0,
          awayYellowCards: 0,
          homeRedCards: 0,
          awayRedCards: 0,
        },
      ],
    };
    const updated = applyMatchPlayerStats(players, [result], clubs, {
      home: ["starter-gk"],
    });
    expect(
      updated.find((candidate) => candidate.id === "starter-gk"),
    ).toMatchObject({
      appearances: 1,
      minutesPlayed: 60,
      goalsConceded: 1,
      cleanSheets: 0,
    });
    expect(
      updated.find((candidate) => candidate.id === "sub-gk"),
    ).toMatchObject({
      appearances: 1,
      minutesPlayed: 30,
      goalsConceded: 2,
      cleanSheets: 0,
    });
  });

  it("uses match events for exact goal and assist attribution", () => {
    const players = [
      player("event-scorer", "home", "FW", 70),
      player("higher-rated-forward", "home", "FW", 99),
      player("event-assister", "home", "WG", 68),
    ];
    const result: MatchResult = {
      ...createResult(2, 0),
      events: [
        createEvent("goal-1", "goal", "event-scorer", 20, "event-assister"),
        createEvent("goal-2", "goal", "event-scorer", 50, "event-assister"),
      ],
    };
    const updated = applyMatchPlayerStats(players, [result], clubs, {
      home: ["event-scorer", "event-assister", "higher-rated-forward"],
    });
    expect(
      updated.find((candidate) => candidate.id === "event-scorer")?.goals,
    ).toBe(2);
    expect(
      updated.find((candidate) => candidate.id === "event-assister")?.assists,
    ).toBe(2);
    expect(
      updated.find((candidate) => candidate.id === "higher-rated-forward"),
    ).toMatchObject({ goals: 0, assists: 0 });
  });

  it("ends a dismissed player’s participation at the red-card minute", () => {
    const players = [player("dismissed", "home", "CB", 80)];
    const result: MatchResult = {
      ...createResult(0, 0),
      events: [createEvent("red-1", "red-card", "dismissed", 60)],
    };
    const updated = applyMatchPlayerStats(players, [result], clubs, {
      home: ["dismissed"],
    });
    expect(
      updated.find((candidate) => candidate.id === "dismissed"),
    ).toMatchObject({ appearances: 1, minutesPlayed: 60 });
  });
});

describe("applyMatchDiscipline", () => {
  it("applies card events to the players who received them", () => {
    const players = [
      player("booked-forward", "home", "FW", 80),
      player("highest-rated-defender", "home", "CB", 99),
    ];
    const result: MatchResult = {
      ...createResult(0, 0),
      events: [createEvent("yellow-1", "yellow-card", "booked-forward", 20)],
    };
    const updated = applyMatchDiscipline(players, [result], clubs);
    expect(
      updated.find((candidate) => candidate.id === "booked-forward"),
    ).toMatchObject({ yellowCards: 1, redCards: 0 });
    expect(
      updated.find((candidate) => candidate.id === "highest-rated-defender"),
    ).toMatchObject({ yellowCards: 0, redCards: 0 });
  });

  it("suspends the player dismissed in the match event", () => {
    const players = [player("dismissed", "home", "CB", 80)];
    const result: MatchResult = {
      ...createResult(0, 0),
      events: [createEvent("red-1", "red-card", "dismissed", 60)],
    };
    const updated = applyMatchDiscipline(players, [result], clubs);
    expect(
      updated.find((candidate) => candidate.id === "dismissed"),
    ).toMatchObject({ yellowCards: 0, redCards: 1, suspensionWeeks: 2 });
  });

  it("suspends a player after five season yellow cards and resets the accumulation counter", () => {
    const players = [player("booked", "home", "CB", 80, { yellowCards: 4 })];
    const firstResult: MatchResult = {
      ...createResult(0, 0),
      events: [createEvent("yellow-1", "yellow-card", "booked", 20)],
    };
    const firstSuspension = applyMatchDiscipline(players, [firstResult], clubs);
    expect(
      firstSuspension.find((candidate) => candidate.id === "booked"),
    ).toMatchObject({ yellowCards: 5, suspensionWeeks: 1 });

    const servedSuspension = { ...firstSuspension[0], suspensionWeeks: 0 };
    const secondResult: MatchResult = {
      ...createResult(0, 0),
      events: [createEvent("yellow-2", "yellow-card", "booked", 20)],
    };
    const afterSuspension = applyMatchDiscipline(
      [servedSuspension],
      [secondResult],
      clubs,
    );
    expect(
      afterSuspension.find((candidate) => candidate.id === "booked"),
    ).toMatchObject({ yellowCards: 6, suspensionWeeks: 0 });

    const nextFourResults: MatchResult[] = Array.from(
      { length: 4 },
      (_, index): MatchResult => ({
        ...createResult(0, 0),
        events: [
          createEvent(`yellow-${index + 3}`, "yellow-card", "booked", 20),
        ],
      }),
    );
    const secondSuspension = applyMatchDiscipline(
      afterSuspension,
      nextFourResults,
      clubs,
    );
    expect(
      secondSuspension.find((candidate) => candidate.id === "booked"),
    ).toMatchObject({ yellowCards: 10, suspensionWeeks: 1 });
  });

  it("applies yellow-card suspensions to legacy results without events", () => {
    const players = [
      player("booked-defender", "home", "CB", 80, { yellowCards: 4 }),
    ];
    const result: MatchResult = { ...createResult(0, 0), homeYellowCards: 1 };
    const updated = applyMatchDiscipline(players, [result], clubs);
    expect(
      updated.find((candidate) => candidate.id === "booked-defender"),
    ).toMatchObject({ yellowCards: 5, suspensionWeeks: 1 });
  });
});

describe("applyMatchCondition", () => {
  it("fatigues players by minutes and recovers bench or resting players", () => {
    const players = [
      player("starter", "home", "MD", 80, { condition: 90 }),
      player("reserve", "home", "MD", 80, { condition: 80 }),
      player("resting", "resting", "MD", 80, { condition: 70 }),
    ];
    const updated = applyMatchCondition(players, [createResult(0, 0)], clubs, {
      home: ["starter"],
    });

    expect(
      updated.find((candidate) => candidate.id === "starter"),
    ).toMatchObject({ condition: 82, injured: false, injuryWeeks: 0 });
    expect(
      updated.find((candidate) => candidate.id === "reserve"),
    ).toMatchObject({ condition: 84, injured: false, injuryWeeks: 0 });
    expect(
      updated.find((candidate) => candidate.id === "resting"),
    ).toMatchObject({ condition: 72, injured: false, injuryWeeks: 0 });
  });

  it("recovers injured players week by week", () => {
    const players = [
      player("injured", "home", "MD", 80, {
        condition: 60,
        injured: true,
        injuryWeeks: 2,
      }),
      player("returning", "home", "MD", 80, {
        condition: 65,
        injured: true,
        injuryWeeks: 1,
      }),
    ];
    const updated = applyMatchCondition(players, [createResult(0, 0)], clubs, {
      home: [],
    });

    expect(
      updated.find((candidate) => candidate.id === "injured"),
    ).toMatchObject({ condition: 65, injured: true, injuryWeeks: 1 });
    expect(
      updated.find((candidate) => candidate.id === "returning"),
    ).toMatchObject({ condition: 70, injured: false, injuryWeeks: 0 });
  });
});
