import type { Transaction } from '../generated/prisma/client.js';
import { roundMoney } from './balance.js';

export interface MonthlyStat {
  month: string;
  income: number;
  expense: number;
  count: number;
}

export interface AccountWithTransactions {
  id: number;
  incoming: Transaction[];
  outgoing: Transaction[];
}

export function computeMonthlyStats(
  accounts: readonly AccountWithTransactions[],
): MonthlyStat[] {
  const accountIds = new Set(accounts.map((account) => account.id));
  const transactions = new Map<number, Transaction>();

  for (const account of accounts) {
    for (const t of account.incoming) {
      transactions.set(t.id, t);
    }
    for (const t of account.outgoing) {
      transactions.set(t.id, t);
    }
  }

  const byMonth = new Map<
    string,
    { income: number; expense: number; count: number }
  >();

  for (const t of transactions.values()) {
    if (t.status !== 'COMPLETED') {
      continue;
    }

    const month = t.createdAt.toISOString().slice(0, 7);
    const bucket = byMonth.get(month) ?? { income: 0, expense: 0, count: 0 };

    bucket.count += 1;

    const fromSelf =
      t.accountFromId !== null && accountIds.has(t.accountFromId);
    const toSelf = t.accountToId !== null && accountIds.has(t.accountToId);

    if (toSelf && !fromSelf) {
      bucket.income += t.amount;
    } else if (fromSelf && !toSelf) {
      bucket.expense += t.amount;
    }

    byMonth.set(month, bucket);
  }

  return [...byMonth.entries()]
    .map(([month, bucket]) => ({
      month,
      income: roundMoney(bucket.income),
      expense: roundMoney(bucket.expense),
      count: bucket.count,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
