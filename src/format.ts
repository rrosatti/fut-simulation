export function formatMoneyMillions(value: number): string {
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  if (absolute >= 1000) return `${sign}£${(absolute / 1000).toFixed(2)}b`;
  if (absolute >= 1) return `${sign}£${absolute.toFixed(2)}m`;
  return `${sign}£${Math.round(absolute * 1000)}k`;
}
