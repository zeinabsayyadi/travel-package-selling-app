import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import {
  AccessControlGuard,
  RequirePermissions,
  RequireRoles,
} from '../authorization/access-control.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import {
  AddBookingNoteDto,
  AssignBookingSupplierDto,
  BookingListQueryDto,
  TransitionBookingDto,
} from './dto/booking.dto.js';
import { BookingService } from './booking.service.js';

@ApiTags('Admin bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('ADMIN', 'SUPER_ADMIN')
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly bookings: BookingService) {}

  @Get()
  @RequirePermissions('bookings.read')
  @ApiOperation({ summary: 'List bookings and private coordination information for staff' })
  @ApiOkResponse({ description: 'Paginated bookings with supplier and audit details.' })
  list(@Query() query: BookingListQueryDto) {
    return this.bookings.listForAdmin(query);
  }

  @Post('orders/:orderId/process')
  @RequirePermissions('bookings.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Idempotently create missing bookings for a checked-out order' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiOkResponse({ description: 'Bookings materialized from immutable order-item snapshots.' })
  processOrder(@Param('orderId', new ParseUUIDPipe({ version: '4' })) orderId: string) {
    return this.bookings.processOrder(orderId);
  }

  @Patch(':id/status')
  @RequirePermissions('bookings.manage')
  @ApiOperation({ summary: 'Apply an allowed booking status transition and record its actor' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: TransitionBookingDto })
  @ApiOkResponse({ description: 'Updated booking with internal status audit trail.' })
  transition(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: TransitionBookingDto,
  ) {
    return this.bookings.transition(id, user.id, input);
  }

  @Post(':id/notes')
  @RequirePermissions('bookings.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add a private coordination note and optional supplier reference' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AddBookingNoteDto })
  @ApiOkResponse({ description: 'Note and reference update recorded in the booking audit trail.' })
  addNote(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: AddBookingNoteDto,
  ) {
    return this.bookings.addNote(id, user.id, input);
  }

  @Patch(':id/supplier')
  @RequirePermissions('bookings.manage')
  @ApiOperation({ summary: 'Assign an active supplier to an unassigned pending booking' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AssignBookingSupplierDto })
  @ApiOkResponse({ description: 'Supplier assignment recorded in the audit trail.' })
  assignSupplier(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: AssignBookingSupplierDto,
  ) {
    return this.bookings.assignSupplier(id, user.id, input);
  }
}
