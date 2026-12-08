import { Args, Float, Int, Mutation, Resolver } from '@nestjs/graphql';
import { Account } from './models/account.model.js';
import { WalletService } from './wallet.service.js';

@Resolver(() => Account)
export class WalletResolver {
  constructor(private readonly wallet: WalletService) {}

  @Mutation(() => Account)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Account> {
    return this.wallet.deposit(accountId, amount);
  }

  @Mutation(() => Account)
  withdraw(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Account> {
    return this.wallet.withdraw(accountId, amount);
  }

  @Mutation(() => Account)
  transfer(
    @Args('fromAccountId', { type: () => Int }) fromAccountId: number,
    @Args('toAccountId', { type: () => Int }) toAccountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Account> {
    return this.wallet.transfer(fromAccountId, toAccountId, amount);
  }
}
