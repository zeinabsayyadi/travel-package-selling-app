import { Controller, Get, Param, ParseUUIDPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AccessControlGuard, RequireRoles } from '../authorization/access-control.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import { PaymentService } from './payment.service.js';

@ApiTags('Customer payments')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('CUSTOMER', 'ADMIN', 'SUPER_ADMIN')
@Controller('payments')
export class PaymentController {
  constructor(private readonly payments: PaymentService) {}

  @Get('zarinpal/readiness')
  @ApiOperation({ summary: 'Read safe ZarinPal configuration readiness details' })
  @ApiOkResponse({
    description: 'Readiness, sandbox mode, and missing setting names without credential values.',
  })
  getZarinPalReadiness() {
    return this.payments.getZarinPalReadiness();
  }

  @Get('me')
  @ApiOperation({ summary: 'List payments belonging to the authenticated account' })
  @ApiOkResponse({ description: 'Paginated customer-safe payment history.' })
  listMine(@CurrentUser() user: AuthenticatedPrincipal, @Query() query: PaginationQueryDto) {
    return this.payments.listCustomerPayments(user.id, query);
  }

  @Post('orders/:orderId/zarinpal')
  @ApiOperation({ summary: 'Create or resume a ZarinPal payment for an owned order' })
  @ApiCreatedResponse({ description: 'Pending payment and gateway redirect URL.' })
  initiate(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('orderId', new ParseUUIDPipe({ version: '4' })) orderId: string,
  ) {
    return this.payments.initiateOrderPayment(user.id, orderId);
  }

  @Get(':paymentId')
  @ApiOperation({ summary: 'Get payment status for the authenticated account' })
  @ApiOkResponse({ description: 'Customer-safe payment state with no authority or merchant data.' })
  getMine(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('paymentId', new ParseUUIDPipe({ version: '4' })) paymentId: string,
  ) {
    return this.payments.getCustomerPayment(user.id, paymentId);
  }

  @Post(':paymentId/verify')
  @ApiOperation({ summary: 'Retry server-side verification for a pending account payment' })
  @ApiOkResponse({ description: 'Current verified, failed, or still-pending payment result.' })
  retryVerification(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('paymentId', new ParseUUIDPipe({ version: '4' })) paymentId: string,
  ) {
    return this.payments.retryCustomerVerification(user.id, paymentId);
  }
}

@ApiTags('ZarinPal callback')
@Controller('payments/zarinpal')
export class ZarinPalCallbackController {
  constructor(private readonly payments: PaymentService) {}

  @Get('callback')
  @ApiOperation({ summary: 'Validate and server-verify a ZarinPal transaction callback' })
  async callback(
    @Query('paymentId') paymentId: string | undefined,
    @Query('Authority') authority: string | undefined,
    @Query('Status') status: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.payments.handleCallback({ paymentId, authority, status });
    response.redirect(303, this.payments.getCustomerResultUrl(result.status, result.paymentId));
  }
}
