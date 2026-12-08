import type { Transaction } from '../generated/prisma/client.js';

export interface Balance {
  balance: number;
  available: number;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeBalance(
  transactions: readonly Transaction[],
  accountId: number,
): Balance {
  const openHolds = new Set<number>();

  for (const t of transactions) {
    if (t.status === 'HELD' && t.accountFromId === accountId) {
      openHolds.add(t.id);
    }
  }

  const resolvedHolds = new Set<number>();

  for (const t of transactions) {
    if (
      t.parentId !== null &&
      openHolds.has(t.parentId) &&
      (t.status === 'COMPLETED' || t.status === 'FAILED')
    ) {
      resolvedHolds.add(t.parentId);
    }
  }

  let balance = 0;

  for (const t of transactions) {
    if (t.status !== 'COMPLETED') {
      continue;
    }
    if (t.accountFromId === accountId) {
      balance -= t.amount;
    }
    if (t.accountToId === accountId) {
      balance += t.amount;
    }
  }

  let held = 0;

  for (const t of transactions) {
    if (
      t.status === 'HELD' &&
      t.accountFromId === accountId &&
      !resolvedHolds.has(t.id)
    ) {
      held += t.amount;
    }
  }

  return {
    balance: roundMoney(balance),
    available: roundMoney(balance - held),
  };
}
