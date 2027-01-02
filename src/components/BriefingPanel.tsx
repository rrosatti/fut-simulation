import { X } from "lucide-react";
import type { Briefing } from "../types";
import "../briefing.css";

interface BriefingPanelProps {
  briefings: Briefing[];
  dismissedBriefings: string[];
  onDismiss: (id: string) => void;
}

export function BriefingPanel({
  briefings,
  dismissedBriefings,
  onDismiss,
}: BriefingPanelProps): JSX.Element | null {
  const visible = briefings.filter((b) => !dismissedBriefings.includes(b.id));
  if (visible.length === 0) return null;
  return (
    <section className="briefing-panel">
      {visible.map((b) => (
        <article key={b.id} className={`briefing-card briefing-${b.kind}`}>
          <div className="briefing-head">
            <span className="briefing-eyebrow">
              {b.kind === "season"
                ? "SEASON BRIEFING"
                : "TRANSFER WINDOW BRIEFING"}
              · {b.season}
            </span>
            <h3>{b.title}</h3>
            <button
              className="briefing-dismiss"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(b.id);
              }}
              aria-label="Dismiss briefing"
            >
              <X size={14} />
            </button>
          </div>
          <p className="briefing-date">
            {new Date(b.date).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </p>
          {b.scoutTargets.length > 0 && (
            <>
              <h4>Scout targets</h4>
              <ul className="briefing-list">
                {b.scoutTargets.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
          {b.adContracts.length > 0 && (
            <>
              <h4>Advertising contracts</h4>
              <ul className="briefing-list">
                {b.adContracts.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
        </article>
      ))}
    </section>
  );
}
