import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { computeBalance, type Balance } from './balance.js';
import { BalanceCacheService } from './balance-cache.service.js';

@Injectable()
export class BalanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: BalanceCacheService,
  ) {}

  async get(accountId: number): Promise<Balance> {
    const cached = this.cache.get(accountId);
    if (cached) {
      return cached;
    }

    const transactions = await this.prisma.transaction.findMany({
      where: {
        OR: [{ accountFromId: accountId }, { accountToId: accountId }],
      },
    });

    const balance = computeBalance(transactions, accountId);
    this.cache.set(accountId, balance);
    return balance;
  }

  invalidate(accountId: number): void {
    this.cache.invalidate(accountId);
  }
}
