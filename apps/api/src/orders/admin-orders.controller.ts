import {
  Body,
  Controller,
  Get,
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
  AddOrderNoteDto,
  AdminOrderListQueryDto,
  CancellationRequestListQueryDto,
  DecideCancellationRequestDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';
import { OrdersService } from './orders.service.js';

@ApiTags('Admin orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('ADMIN', 'SUPER_ADMIN')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('cancellations')
  @RequirePermissions('orders.cancellations.read')
  @ApiOperation({ summary: 'List customer cancellation requests for staff review' })
  @ApiOkResponse({ description: 'Paginated customer cancellation requests and decision state.' })
  cancellationQueue(@Query() query: CancellationRequestListQueryDto) {
    return this.orders.listCancellationRequests(query);
  }

  @Patch('cancellations/:requestId')
  @RequirePermissions('orders.cancellations.decide')
  @ApiOperation({ summary: 'Approve or reject a pending customer cancellation request' })
  @ApiParam({ name: 'requestId', format: 'uuid' })
  @ApiBody({ type: DecideCancellationRequestDto })
  @ApiOkResponse({
    description:
      'Decision and audit are recorded; no order, booking, or payment status changes automatically.',
  })
  decideCancellation(
    @Param('requestId', new ParseUUIDPipe({ version: '4' })) requestId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: DecideCancellationRequestDto,
  ) {
    return this.orders.decideCancellation(requestId, user.id, input);
  }

  @Get()
  @RequirePermissions('orders.read')
  @ApiOperation({ summary: 'List orders with customer, payment, and booking summaries' })
  @ApiOkResponse({ description: 'Database-paginated administrative order list.' })
  list(@Query() query: AdminOrderListQueryDto) {
    return this.orders.listForAdmin(query);
  }

  @Get(':id/notes')
  @RequirePermissions('orders.notes.manage')
  @ApiOperation({ summary: 'Read private internal notes for an order' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Private order notes with staff attribution.' })
  notes(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.orders.listInternalNotes(id);
  }

  @Post(':id/notes')
  @RequirePermissions('orders.notes.manage')
  @ApiOperation({ summary: 'Add a private internal note to an order' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AddOrderNoteDto })
  @ApiOkResponse({ description: 'Private note recorded in the order audit history.' })
  addNote(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: AddOrderNoteDto,
  ) {
    return this.orders.addInternalNote(id, user.id, input);
  }

  @Patch(':id/status')
  @RequirePermissions('orders.status.manage')
  @ApiOperation({ summary: 'Apply an allowed order-status transition and record its actor' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateOrderStatusDto })
  @ApiOkResponse({
    description: 'Order status transition, with payment and booking statuses left unchanged.',
  })
  changeStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: UpdateOrderStatusDto,
  ) {
    return this.orders.changeStatus(id, user.id, input);
  }

  @Get(':id')
  @RequirePermissions('orders.read')
  @ApiOperation({
    summary: 'Get customer, immutable purchase, booking, payment, and audit details',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Administrative order details without supplier cost fields.' })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.orders.getForAdmin(id);
  }
}
