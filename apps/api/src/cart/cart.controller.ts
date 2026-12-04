import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import { AccessControlGuard, RequireRoles } from '../authorization/access-control.guard.js';
import type { AuthenticatedPrincipal } from '../users/users.service.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { CartService } from './cart.service.js';

@ApiTags('Customer cart')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('CUSTOMER', 'ADMIN', 'SUPER_ADMIN')
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get the current customer cart and current public prices' })
  @ApiOkResponse({ description: 'Current customer cart with grouped currency subtotals.' })
  getCurrent(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.cart.getCurrentCart(user.id);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add a supported published product to the current customer cart' })
  @ApiBody({ type: AddCartItemDto })
  @ApiCreatedResponse({ description: 'Updated customer cart.' })
  addItem(@CurrentUser() user: AuthenticatedPrincipal, @Body() input: AddCartItemDto) {
    return this.cart.addItem(user.id, input.productId, input.quantity);
  }

  @Patch('items/:itemId')
  @ApiOperation({ summary: 'Set a cart item quantity' })
  @ApiBody({ type: UpdateCartItemDto })
  @ApiOkResponse({ description: 'Updated customer cart.' })
  updateItem(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() input: UpdateCartItemDto,
  ) {
    return this.cart.updateItem(user.id, itemId, input.quantity);
  }

  @Delete('items/:itemId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an item from the current customer cart' })
  @ApiOkResponse({ description: 'Cart item removed.' })
  removeItem(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.cart.removeItem(user.id, itemId);
  }

  @Delete('items')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear the current customer cart' })
  @ApiOkResponse({ description: 'Current cart cleared.' })
  clear(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.cart.clearCart(user.id);
  }
}
