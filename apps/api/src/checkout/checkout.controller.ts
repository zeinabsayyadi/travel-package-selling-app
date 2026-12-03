import { Body, Controller, Headers, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AccessControlGuard, RequireRoles } from '../authorization/access-control.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import { CreateCheckoutDto } from './dto/create-checkout.dto.js';
import { CheckoutService } from './checkout.service.js';

@ApiTags('Customer checkout')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('CUSTOMER')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a pending order from the authenticated customer’s current cart',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Stable key for safe retries; 8–128 visible ASCII characters.',
  })
  @ApiCreatedResponse({
    description:
      'Order confirmation with exact totals. No payment is taken and no booking is confirmed.',
  })
  create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() input: CreateCheckoutDto,
  ) {
    return this.checkout.createOrder(user.id, idempotencyKey, input);
  }
}
