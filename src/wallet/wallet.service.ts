import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TransactionStatus } from '../generated/prisma/client.js';
import { AccountLockService } from './account-lock.service.js';
import { BalanceService } from './balance.service.js';
import { UserService } from './user.service.js';
import type { Account } from './models/account.model.js';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locks: AccountLockService,
    private readonly balance: BalanceService,
    private readonly users: UserService,
  ) {}

  deposit(accountId: number, amount: number): Promise<Account> {
    this.assertPositiveAmount(amount);

    return this.locks.runExclusive([accountId], async () => {
      await this.ensureAccount(accountId);

      await this.prisma.transaction.create({
        data: {
          accountFromId: null,
          accountToId: accountId,
          amount,
          status: TransactionStatus.COMPLETED,
          createdAt: new Date(),
        },
      });

      this.balance.invalidate(accountId);
      return this.users.getAccount(accountId);
    });
  }

  withdraw(accountId: number, amount: number): Promise<Account> {
    this.assertPositiveAmount(amount);

    return this.locks.runExclusive([accountId], async () => {
      await this.ensureAccount(accountId);

      const { available } = await this.balance.get(accountId);
      if (amount > available) {
        throw new BadRequestException('Insufficient funds');
      }

      await this.prisma.transaction.create({
        data: {
          accountFromId: accountId,
          accountToId: null,
          amount,
          status: TransactionStatus.COMPLETED,
          createdAt: new Date(),
        },
      });

      this.balance.invalidate(accountId);
      return this.users.getAccount(accountId);
    });
  }

  transfer(
    fromAccountId: number,
    toAccountId: number,
    amount: number,
  ): Promise<Account> {
    this.assertPositiveAmount(amount);

    if (fromAccountId === toAccountId) {
      throw new BadRequestException('Cannot transfer to the same account');
    }

    return this.locks.runExclusive([fromAccountId, toAccountId], async () => {
      await this.ensureAccount(fromAccountId);
      await this.ensureAccount(toAccountId);

      const { available } = await this.balance.get(fromAccountId);
      if (amount > available) {
        throw new BadRequestException('Insufficient funds');
      }

      await this.prisma.transaction.create({
        data: {
          accountFromId: fromAccountId,
          accountToId: toAccountId,
          amount,
          status: TransactionStatus.COMPLETED,
          createdAt: new Date(),
        },
      });

      this.balance.invalidate(fromAccountId);
      this.balance.invalidate(toAccountId);
      return this.users.getAccount(fromAccountId);
    });
  }

  private async ensureAccount(accountId: number): Promise<void> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });
    if (!account) {
      throw new NotFoundException(`Account "${accountId}" not found`);
    }
  }

  private assertPositiveAmount(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Amount must be a positive number');
    }
  }
}
