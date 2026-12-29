import type { Club } from "../types";

interface ClubBadgeProps {
  club?: Club;
  small?: boolean;
}

export function ClubBadge({
  club,
  small = false,
}: ClubBadgeProps): JSX.Element {
  return (
    <span
      className={small ? "club-badge small" : "club-badge"}
      style={{ background: club?.color || "#cf3f51" }}
    >
      {club?.short || "FC"}
    </span>
  );
}
