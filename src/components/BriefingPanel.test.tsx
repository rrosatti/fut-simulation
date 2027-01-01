import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BriefingPanel } from "./BriefingPanel";
import type { Briefing } from "../types";

const briefing: Briefing = {
  id: "season-2025/26",
  season: "2025/26",
  date: "2025-08-16T12:00:00.000Z",
  title: "2025/26 season briefing",
  kind: "season",
  scoutTargets: ["Rival XI · Level 72"],
  adContracts: ["Sponsor X · Centre circle"],
};

const noop = (): void => undefined;

describe("BriefingPanel", () => {
  it("renders undismissed briefings with scout targets and ad contracts", () => {
    const html = renderToStaticMarkup(
      <BriefingPanel
        briefings={[briefing]}
        dismissedBriefings={[]}
        onDismiss={noop}
      />,
    );
    expect(html).toContain("SEASON BRIEFING");
    expect(html).toContain("2025/26 season briefing");
    expect(html).toContain("Scout targets");
    expect(html).toContain("Rival XI · Level 72");
    expect(html).toContain("Advertising contracts");
    expect(html).toContain("Sponsor X · Centre circle");
  });

  it("hides dismissed briefings", () => {
    const html = renderToStaticMarkup(
      <BriefingPanel
        briefings={[briefing]}
        dismissedBriefings={[briefing.id]}
        onDismiss={noop}
      />,
    );
    expect(html).toBe("");
  });

  it("renders nothing when there are no briefings", () => {
    const html = renderToStaticMarkup(
      <BriefingPanel briefings={[]} dismissedBriefings={[]} onDismiss={noop} />,
    );
    expect(html).toBe("");
  });
});
