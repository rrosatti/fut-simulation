export function formatMoneyMillions(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1000) return `£${(value / 1000).toFixed(2)}b`;
  if (absolute >= 1) return `£${value.toFixed(2)}m`;
  return `£${Math.round(value * 1000)}k`;
}
