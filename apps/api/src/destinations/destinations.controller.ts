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
  Query,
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
import { CreateImageDto, ReorderImagesDto, UpdateImageDto } from '../common/dto/image.dto.js';
import { ProductListQueryDto } from '../products/dto/product.dto.js';
import { ProductsService } from '../products/products.service.js';
import {
  CreateDestinationDto,
  DestinationLifecycleDto,
  DestinationListQueryDto,
  UpdateDestinationDto,
} from './dto/destination.dto.js';
import { DestinationsService } from './destinations.service.js';

@ApiTags('Destinations')
@Controller('destinations')
export class PublicDestinationsController {
  constructor(
    private readonly destinations: DestinationsService,
    private readonly products: ProductsService,
  ) {}

  @Get('featured')
  @ApiOperation({ summary: 'List featured active destinations' })
  @ApiOkResponse({
    description: 'Featured destinations with public image metadata and pagination.',
  })
  featured(@Query() query: DestinationListQueryDto) {
    return this.destinations.listPublic(query, true);
  }

  @Get()
  @ApiOperation({ summary: 'Browse active destinations' })
  @ApiOkResponse({ description: 'Public destination directory.' })
  list(@Query() query: DestinationListQueryDto) {
    return this.destinations.listPublic(query);
  }

  @Get(':slug/products')
  @ApiOperation({ summary: 'List published products for an active destination' })
  @ApiParam({ name: 'slug' })
  @ApiOkResponse({ description: 'Filtered and paginated public catalogue for this destination.' })
  @ApiNotFoundResponse({ description: 'Destination not found.' })
  productsAtDestination(@Param('slug') slug: string, @Query() query: ProductListQueryDto) {
    return this.products.listPublicByDestinationSlug(slug, query);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get an active destination by slug' })
  @ApiParam({ name: 'slug' })
  @ApiOkResponse({ description: 'Public destination details.' })
  @ApiNotFoundResponse({ description: 'Destination not found.' })
  get(@Param('slug') slug: string) {
    return this.destinations.getPublicBySlug(slug);
  }
}

@ApiTags('Admin destinations')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@Controller('admin/destinations')
export class AdminDestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  @Post()
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Create a destination' })
  @ApiBody({ type: CreateDestinationDto })
  @ApiCreatedResponse({ description: 'Created destination, including administrative state.' })
  create(@Body() input: CreateDestinationDto) {
    return this.destinations.create(input);
  }

  @Get()
  @RequirePermissions('destinations.read')
  @ApiOperation({ summary: 'List destinations, including inactive and archived records' })
  @ApiOkResponse({ description: 'Paginated administrative destination list.' })
  list(@Query() query: DestinationListQueryDto) {
    return this.destinations.listAdmin(query);
  }

  @Get(':id')
  @RequirePermissions('destinations.read')
  @ApiOperation({ summary: 'Get a destination by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Administrative destination detail.' })
  @ApiNotFoundResponse({ description: 'Destination not found.' })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.destinations.getAdminById(id);
  }

  @Patch(':id')
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Update destination content and hierarchy' })
  @ApiBody({ type: UpdateDestinationDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Updated destination.' })
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: UpdateDestinationDto,
  ) {
    return this.destinations.update(id, input);
  }

  @Patch(':id/status')
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Activate, deactivate, or archive a destination' })
  @ApiBody({ type: DestinationLifecycleDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Updated destination lifecycle state.' })
  lifecycle(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: DestinationLifecycleDto,
  ) {
    return this.destinations.applyLifecycle(id, input);
  }

  @Post(':id/images')
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Add destination image metadata; uploads are not supported' })
  @ApiBody({ type: CreateImageDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ description: 'Created URL-based image metadata.' })
  createImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: CreateImageDto,
  ) {
    return this.destinations.createImage(id, input);
  }

  @Patch(':id/images/reorder')
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Set destination image order' })
  @ApiBody({ type: ReorderImagesDto })
  reorderImages(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: ReorderImagesDto,
  ) {
    return this.destinations.reorderImages(id, input);
  }

  @Patch(':id/images/:imageId')
  @RequirePermissions('destinations.manage')
  @ApiOperation({ summary: 'Update destination image metadata' })
  @ApiBody({ type: UpdateImageDto })
  updateImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
    @Body() input: UpdateImageDto,
  ) {
    return this.destinations.updateImage(id, imageId, input);
  }

  @Delete(':id/images/:imageId')
  @RequirePermissions('destinations.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete destination image metadata' })
  deleteImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
  ) {
    return this.destinations.deleteImage(id, imageId);
  }
}
