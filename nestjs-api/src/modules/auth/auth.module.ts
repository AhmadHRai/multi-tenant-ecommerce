import { Module } from '@nestjs/common';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { getAuthEnv } from '../../common/config/env.schema';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshTokenService } from './refresh-token.service';
import { UsersModule } from '../users/users.module';
import { CartModule } from '../cart/cart.module';

@Module({
  imports: [
    UsersModule,
    CartModule,
    JwtModule.registerAsync({
      global: true,
      useFactory: (): JwtModuleOptions => {
        const authEnv = getAuthEnv();
        const expiresIn = authEnv.accessExpiresIn as NonNullable<
          JwtModuleOptions['signOptions']
        >['expiresIn'];
        return {
          secret: authEnv.jwtSecret,
          signOptions: { expiresIn },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokenService],
  exports: [AuthService, RefreshTokenService],
})
export class AuthModule {}
