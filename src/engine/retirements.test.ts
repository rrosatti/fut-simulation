import { describe, expect, it } from "vitest";
import { createTestPlayer } from "../testing/factories";
import { processRetirements, selectRetiringPlayers } from "./retirements";

describe("retirements engine", () => {
  it("selects players aged 33+ for retirement", () => {
    const players = [
      createTestPlayer("young", "c1", "FW", 70, { age: 22 }),
      createTestPlayer("old-1", "c1", "FW", 70, { age: 36 }),
      createTestPlayer("old-2", "c1", "MD", 70, { age: 34 }),
    ];
    const retiring = selectRetiringPlayers(players, "c1");
    expect(retiring).toContain("old-1");
  });

  it("filters out retiring players from squad", () => {
    const players = [
      createTestPlayer("young", "c1", "FW", 70, { age: 22 }),
      createTestPlayer("retiring", "c1", "FW", 70, { age: 35 }),
    ];
    const surviving = processRetirements(players, ["retiring"]);
    expect(surviving).toHaveLength(1);
    expect(surviving[0].id).toBe("young");
  });
});
