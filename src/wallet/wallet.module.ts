import { Module } from '@nestjs/common';
import { AccountLockService } from './account-lock.service.js';
import { BalanceCacheService } from './balance-cache.service.js';
import { BalanceService } from './balance.service.js';
import { UserResolver } from './user.resolver.js';
import { UserService } from './user.service.js';
import { WalletResolver } from './wallet.resolver.js';
import { WalletService } from './wallet.service.js';

@Module({
  providers: [
    AccountLockService,
    BalanceCacheService,
    BalanceService,
    UserService,
    WalletService,
    UserResolver,
    WalletResolver,
  ],
})
export class WalletModule {}
