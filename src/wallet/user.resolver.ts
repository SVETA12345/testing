import { Args, Query, Resolver } from '@nestjs/graphql';
import { User } from './models/user.model.js';
import { UserService } from './user.service.js';

@Resolver(() => User)
export class UserResolver {
  constructor(private readonly users: UserService) {}

  @Query(() => User)
  user(@Args('name') name: string): Promise<User> {
    return this.users.getUser(name);
  }
}
