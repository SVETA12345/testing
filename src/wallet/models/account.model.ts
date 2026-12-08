import { Field, Float, ObjectType } from '@nestjs/graphql';
import { Transaction } from './transaction.model.js';

@ObjectType()
export class Account {
  @Field()
  currency!: string;

  @Field(() => Float)
  balance!: number;

  @Field(() => Float)
  available!: number;

  @Field(() => [Transaction])
  transactions!: Transaction[];
}
