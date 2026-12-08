import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class MonthlyStat {
  @Field()
  month!: string;

  @Field(() => Float)
  income!: number;

  @Field(() => Float)
  expense!: number;

  @Field(() => Int)
  count!: number;
}
