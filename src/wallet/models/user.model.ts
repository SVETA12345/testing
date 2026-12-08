import { Field, ObjectType } from '@nestjs/graphql';
import { Account } from './account.model.js';
import { MonthlyStat } from './monthly-stat.model.js';

@ObjectType()
export class User {
  @Field()
  name!: string;

  @Field(() => [Account])
  accounts!: Account[];

  @Field(() => [MonthlyStat])
  monthlyStats!: MonthlyStat[];
}
