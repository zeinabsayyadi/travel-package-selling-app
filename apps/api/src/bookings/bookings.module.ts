import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AdminBookingsController } from './admin-bookings.controller.js';
import { BookingsController } from './bookings.controller.js';
import { BookingService } from './booking.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [BookingsController, AdminBookingsController],
  providers: [BookingService, AccessTokenGuard],
  exports: [BookingService],
})
export class BookingsModule {}
