import { fileURLToPath } from 'node:url';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { CartModule } from './cart/cart.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { CheckoutModule } from './checkout/checkout.module.js';
import { AuthorizationModule } from './authorization/authorization.module.js';
import { validateEnvironment } from './config/environment.js';
import { DatabaseModule } from './database/database.module.js';
import { DestinationsModule } from './destinations/destinations.module.js';
import { ProductsModule } from './products/products.module.js';
import { RolesModule } from './roles/roles.module.js';
import { SuppliersModule } from './suppliers/suppliers.module.js';
import { UsersModule } from './users/users.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { AdminDashboardModule } from './admin-dashboard/admin-dashboard.module.js';
import { PaymentModule } from './payments/payment.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: fileURLToPath(new URL('../.env', import.meta.url)),
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    DestinationsModule,
    SuppliersModule,
    ProductsModule,
    UsersModule,
    RolesModule,
    AuthorizationModule,
    AuthModule,
    CartModule,
    BookingsModule,
    CheckoutModule,
    OrdersModule,
    AdminDashboardModule,
    PaymentModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
