export function isTransferWindowOpen(date: string): boolean {
  const month = Number(date.slice(5, 7));
  return month === 1 || month === 8 || month === 9;
}
