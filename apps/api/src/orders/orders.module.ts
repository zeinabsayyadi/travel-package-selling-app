import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule, BookingsModule],
  controllers: [AdminOrdersController],
  providers: [AccessTokenGuard, OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
