import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AdminSuppliersController } from './suppliers.controller.js';
import { SuppliersService } from './suppliers.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [AdminSuppliersController],
  providers: [SuppliersService, AccessTokenGuard],
  exports: [SuppliersService],
})
export class SuppliersModule {}
