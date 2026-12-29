import { describe, expect, it } from "vitest";
import { formatMoneyMillions } from "./format";

describe("formatMoneyMillions", () => {
  it("formats thousands with a k suffix", () => {
    expect(formatMoneyMillions(0.85)).toBe("£850k");
  });

  it("formats millions with an m suffix", () => {
    expect(formatMoneyMillions(2.4)).toBe("£2.40m");
  });

  it("formats billions with a b suffix", () => {
    expect(formatMoneyMillions(1100)).toBe("£1.10b");
  });

  it("keeps negative values readable", () => {
    expect(formatMoneyMillions(-1.5)).toBe("-£1.50m");
  });
});
