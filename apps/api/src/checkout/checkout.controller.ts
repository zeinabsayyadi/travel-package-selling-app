import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AccessControlGuard, RequireRoles } from '../authorization/access-control.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import { CreateCheckoutDto } from './dto/create-checkout.dto.js';
import { CustomerOrderQueryDto } from './dto/customer-order-query.dto.js';
import { CheckoutService } from './checkout.service.js';
import { CreateCancellationRequestDto } from '../orders/dto/order.dto.js';
import { OrdersService } from '../orders/orders.service.js';

@ApiTags('Customer checkout')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('CUSTOMER', 'ADMIN', 'SUPER_ADMIN')
@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly checkout: CheckoutService,
    private readonly orders: OrdersService,
  ) {}

  @Get('orders/me')
  @ApiOperation({ summary: 'List orders belonging to the authenticated customer' })
  @ApiOkResponse({ description: 'Paginated customer-safe order confirmations.' })
  listMine(@CurrentUser() user: AuthenticatedPrincipal, @Query() query: CustomerOrderQueryDto) {
    return this.checkout.listCustomerOrders(user.id, query);
  }

  @Get('orders/:orderReference')
  @ApiOperation({ summary: 'Get customer-safe order details by UUID or public order reference' })
  @ApiParam({
    name: 'orderReference',
    description: 'Order UUID or its uppercase public reference.',
  })
  @ApiOkResponse({ description: 'Historical item snapshots, payments, and per-item bookings.' })
  getMine(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('orderReference') orderReference: string,
  ) {
    return this.checkout.getCustomerOrder(user.id, orderReference);
  }

  @Post('orders/:orderReference/cancellation-requests')
  @ApiOperation({ summary: 'Request cancellation review for the authenticated customer’s order' })
  @ApiParam({ name: 'orderReference', description: 'Order UUID or uppercase public reference.' })
  @ApiCreatedResponse({
    description:
      'Request is queued for staff review; no booking cancellation or refund is performed.',
  })
  requestCancellation(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('orderReference', new ParseUUIDPipe({ version: '4' })) orderReference: string,
    @Body() input: CreateCancellationRequestDto,
  ) {
    return this.orders.requestCancellation(user.id, orderReference, input);
  }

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
