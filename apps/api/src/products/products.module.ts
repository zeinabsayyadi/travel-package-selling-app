import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { AdminPackageContentController } from './package-content.controller.js';
import { PackageContentService } from './package-content.service.js';
import { AdminProductsController, PublicProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [AdminProductsController, PublicProductsController, AdminPackageContentController],
  providers: [ProductsService, PackageContentService, AccessTokenGuard],
  exports: [ProductsService],
})
export class ProductsModule {}
