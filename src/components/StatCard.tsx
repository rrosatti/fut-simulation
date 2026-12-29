interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  accent: string;
}

export function StatCard({
  label,
  value,
  detail,
  accent,
}: StatCardProps): JSX.Element {
  return (
    <div className={`stat-card ${accent}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
