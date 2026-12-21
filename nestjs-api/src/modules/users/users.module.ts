import { Module } from '@nestjs/common';
import { AdminUsersController } from './admin-users.controller';
import { UsersMeController } from './me.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [AdminUsersController, UsersMeController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
