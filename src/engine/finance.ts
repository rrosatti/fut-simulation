import type { FinanceCategory, FinanceTransaction } from '../types';

export interface FinanceEntry {
  description: string;
  category: FinanceCategory;
  amount: number;
}

export interface FinanceResult {
  transactions: FinanceTransaction[];
  balance: number;
}

export function applyTransactions(
  transactions: FinanceTransaction[],
  previousBalance: number,
  season: string,
  date: string,
  entries: FinanceEntry[]
): FinanceResult {
  let balance = previousBalance;
  const created = entries.map((entry, index) => {
    balance = Math.round((balance + entry.amount) * 100) / 100;
    const amount = Math.round(entry.amount * 100) / 100;
    return {
      id: `tx-${transactions.length + index + 1}`,
      season,
      date,
      description: entry.description,
      category: entry.category,
      amount,
      balanceAfter: balance
    };
  });
  return { transactions: [...transactions, ...created], balance };
}
