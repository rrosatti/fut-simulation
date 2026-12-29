import { describe, expect, it } from 'vitest';
import { applyTransactions } from './finance';

describe('applyTransactions', () => {
  it('records entries with running balances', () => {
    const result = applyTransactions([], 10, '2025/26', '2025-08-16', [
      { description: 'Ticket income', category: 'tickets', amount: 1.194 },
      { description: 'Wages', category: 'wages', amount: -0.35 }
    ]);

    expect(result.balance).toBe(10.84);
    expect(result.transactions).toEqual([
      { id: 'tx-1', season: '2025/26', date: '2025-08-16', description: 'Ticket income', category: 'tickets', amount: 1.19, balanceAfter: 11.19 },
      { id: 'tx-2', season: '2025/26', date: '2025-08-16', description: 'Wages', category: 'wages', amount: -0.35, balanceAfter: 10.84 }
    ]);
  });

  it('continues transaction ids and balances from an existing ledger', () => {
    const result = applyTransactions([
      { id: 'tx-1', season: '2025/26', date: '2025-08-16', description: 'Opening transaction', category: 'other', amount: 10, balanceAfter: 10 }
    ], 10, '2025/26', '2025-08-23', [
      { description: 'Advertising', category: 'advertising', amount: 0.8 }
    ]);

    expect(result.transactions).toHaveLength(2);
    expect(result.transactions[1].id).toBe('tx-2');
    expect(result.transactions[1].balanceAfter).toBe(10.8);
  });
});
