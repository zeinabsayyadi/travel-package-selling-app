import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { ProductsModule } from '../products/products.module.js';
import { DestinationsService } from './destinations.service.js';
import {
  AdminDestinationsController,
  PublicDestinationsController,
} from './destinations.controller.js';

@Module({
  imports: [AuthModule, AuthorizationModule, ProductsModule],
  controllers: [PublicDestinationsController, AdminDestinationsController],
  providers: [DestinationsService, AccessTokenGuard],
  exports: [DestinationsService],
})
export class DestinationsModule {}
