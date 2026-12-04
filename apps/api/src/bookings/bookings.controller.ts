import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { AccessControlGuard, RequireRoles } from '../authorization/access-control.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import { BookingService } from './booking.service.js';

@ApiTags('Customer bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('CUSTOMER', 'ADMIN', 'SUPER_ADMIN')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingService) {}

  @Get('me')
  @ApiOperation({ summary: 'List booking progress for the authenticated customer' })
  @ApiOkResponse({
    description:
      'Customer-safe booking status, product title, participant count and order reference.',
  })
  getMine(@CurrentUser() user: AuthenticatedPrincipal, @Query() query: PaginationQueryDto) {
    return this.bookings.getCustomerBookings(user.id, query);
  }
}
