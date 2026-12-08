import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Transaction } from '../generated/prisma/client.js';
import { computeBalance } from './balance.js';
import { BalanceCacheService } from './balance-cache.service.js';
import { computeMonthlyStats } from './stats.js';
import type { Account as AccountModel } from './models/account.model.js';
import type { User as UserModel } from './models/user.model.js';

interface AccountRow {
  id: number;
  currency: string;
  incoming: Transaction[];
  outgoing: Transaction[];
}

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: BalanceCacheService,
  ) {}

  async getUser(name: string): Promise<UserModel> {
    const user = await this.prisma.user.findFirst({
      where: { name },
      include: { accounts: { include: { incoming: true, outgoing: true } } },
    });

    if (!user) {
      throw new NotFoundException(`User "${name}" not found`);
    }

    const accounts = user.accounts.map((account) =>
      this.assembleAccount(account),
    );
    const monthlyStats = computeMonthlyStats(user.accounts);

    return { name: user.name, accounts, monthlyStats };
  }

  async getAccount(accountId: number): Promise<AccountModel> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      include: { incoming: true, outgoing: true },
    });

    if (!account) {
      throw new NotFoundException(`Account "${accountId}" not found`);
    }

    return this.assembleAccount(account);
  }

  private assembleAccount(account: AccountRow): AccountModel {
    const all = [...account.incoming, ...account.outgoing].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
    );

    const { balance, available } = computeBalance(all, account.id);
    this.cache.set(account.id, { balance, available });

    return {
      currency: account.currency,
      balance,
      available,
      transactions: all.map((t) => ({
        amount: t.amount,
        createdAt: t.createdAt,
      })),
    };
  }
}
