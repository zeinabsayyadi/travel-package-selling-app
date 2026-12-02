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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AccessControlGuard, RequirePermissions } from '../authorization/access-control.guard.js';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import {
  CreateItineraryDayDto,
  CreatePackageComponentDto,
  ReorderPackageItemsDto,
  UpdateItineraryDayDto,
  UpdatePackageComponentDto,
} from './dto/package-content.dto.js';
import { PackageContentService } from './package-content.service.js';

@ApiTags('Admin trip package content')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@Controller('admin/products/:productId/package')
export class AdminPackageContentController {
  constructor(private readonly content: PackageContentService) {}

  @Get('components')
  @RequirePermissions('products.read')
  @ApiOperation({ summary: 'List package components in display order' })
  @ApiParam({ name: 'productId', format: 'uuid' })
  @ApiOkResponse({ description: 'Components with supplier cost details for authorized staff.' })
  listComponents(@Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string) {
    return this.content.listComponents(productId);
  }

  @Post('components')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Add a package component' })
  @ApiBody({ type: CreatePackageComponentDto })
  @ApiCreatedResponse({ description: 'Created package component.' })
  createComponent(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Body() input: CreatePackageComponentDto,
  ) {
    return this.content.createComponent(productId, input);
  }

  @Patch('components/reorder')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Set package component order' })
  @ApiBody({ type: ReorderPackageItemsDto })
  reorderComponents(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Body() input: ReorderPackageItemsDto,
  ) {
    return this.content.reorderComponents(productId, input);
  }

  @Patch('components/:componentId')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Update a package component' })
  @ApiBody({ type: UpdatePackageComponentDto })
  @ApiParam({ name: 'componentId', format: 'uuid' })
  updateComponent(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('componentId', new ParseUUIDPipe({ version: '4' })) componentId: string,
    @Body() input: UpdatePackageComponentDto,
  ) {
    return this.content.updateComponent(productId, componentId, input);
  }

  @Delete('components/:componentId')
  @RequirePermissions('products.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a package component' })
  deleteComponent(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('componentId', new ParseUUIDPipe({ version: '4' })) componentId: string,
  ) {
    return this.content.deleteComponent(productId, componentId);
  }

  @Get('itinerary')
  @RequirePermissions('products.read')
  @ApiOperation({ summary: 'List itinerary days in day-number order' })
  listItinerary(@Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string) {
    return this.content.listItinerary(productId);
  }

  @Post('itinerary')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Add the next itinerary day' })
  @ApiBody({ type: CreateItineraryDayDto })
  @ApiCreatedResponse({ description: 'Created itinerary day.' })
  createItineraryDay(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Body() input: CreateItineraryDayDto,
  ) {
    return this.content.createItineraryDay(productId, input);
  }

  @Patch('itinerary/reorder')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Set itinerary day order' })
  @ApiBody({ type: ReorderPackageItemsDto })
  reorderItinerary(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Body() input: ReorderPackageItemsDto,
  ) {
    return this.content.reorderItinerary(productId, input);
  }

  @Patch('itinerary/:dayId')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Update an itinerary day' })
  @ApiBody({ type: UpdateItineraryDayDto })
  @ApiParam({ name: 'dayId', format: 'uuid' })
  updateItineraryDay(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('dayId', new ParseUUIDPipe({ version: '4' })) dayId: string,
    @Body() input: UpdateItineraryDayDto,
  ) {
    return this.content.updateItineraryDay(productId, dayId, input);
  }

  @Delete('itinerary/:dayId')
  @RequirePermissions('products.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove an itinerary day; attached components become unassigned' })
  @ApiNotFoundResponse({ description: 'Itinerary day not found in this product package.' })
  deleteItineraryDay(
    @Param('productId', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Param('dayId', new ParseUUIDPipe({ version: '4' })) dayId: string,
  ) {
    return this.content.deleteItineraryDay(productId, dayId);
  }
}
