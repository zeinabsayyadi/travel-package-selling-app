import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminDashboardService } from './admin-dashboard.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [AdminDashboardController],
  providers: [AccessTokenGuard, AdminDashboardService],
})
export class AdminDashboardModule {}
