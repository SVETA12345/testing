import { Injectable } from '@nestjs/common';
import type { Balance } from './balance.js';

interface CacheEntry extends Balance {
  expiresAt: number;
}

const TTL_MS = 30_000;

@Injectable()
export class BalanceCacheService {
  private readonly entries = new Map<number, CacheEntry>();

  get(accountId: number): Balance | undefined {
    const entry = this.entries.get(accountId);
    if (!entry) {
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(accountId);
      return undefined;
    }
    return { balance: entry.balance, available: entry.available };
  }

  set(accountId: number, balance: Balance): void {
    this.entries.set(accountId, { ...balance, expiresAt: Date.now() + TTL_MS });
  }

  invalidate(accountId: number): void {
    this.entries.delete(accountId);
  }
}
