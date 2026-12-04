import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { PaymentController, ZarinPalCallbackController } from './payment.controller.js';
import { PaymentService } from './payment.service.js';
import { ZarinPalHttpClient, ZarinPalProvider } from './zarinpal.provider.js';

@Module({
  imports: [AuthModule, AuthorizationModule, BookingsModule],
  controllers: [PaymentController, ZarinPalCallbackController],
  providers: [PaymentService, ZarinPalProvider, ZarinPalHttpClient],
  exports: [PaymentService],
})
export class PaymentModule {}
