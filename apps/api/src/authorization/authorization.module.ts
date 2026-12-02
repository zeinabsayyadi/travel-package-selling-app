import { Module } from '@nestjs/common';
import { AccessControlGuard } from './access-control.guard.js';

@Module({
  providers: [AccessControlGuard],
  exports: [AccessControlGuard],
})
export class AuthorizationModule {}
