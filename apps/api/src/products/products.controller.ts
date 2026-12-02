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
import { ProductsService } from './products.service.js';
import {
  AdminProductListQueryDto,
  CreateProductDto,
  ProductLifecycleAction,
  ProductListQueryDto,
  UpdateProductDto,
} from './dto/product.dto.js';

@ApiTags('Products')
@Controller('products')
export class PublicProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get('featured')
  @ApiOperation({ summary: 'List featured published products' })
  @ApiOkResponse({ description: 'Featured public products with customer-visible prices.' })
  featured(@Query() query: ProductListQueryDto) {
    return this.products.listPublic(query, true);
  }

  @Get()
  @ApiOperation({ summary: 'Browse published products' })
  @ApiOkResponse({ description: 'Filtered and paginated public catalogue.' })
  list(@Query() query: ProductListQueryDto) {
    return this.products.listPublic(query);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get a published product by globally unique slug' })
  @ApiParam({ name: 'slug' })
  @ApiOkResponse({
    description: 'Public product data; supplier costs and private supplier fields are omitted.',
  })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  get(@Param('slug') slug: string) {
    return this.products.getPublicBySlug(slug);
  }
}

@ApiTags('Admin products')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @Post()
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Create a draft product with type-specific details' })
  @ApiBody({ type: CreateProductDto })
  @ApiCreatedResponse({ description: 'Created draft product.' })
  create(@Body() input: CreateProductDto) {
    return this.products.create(input);
  }

  @Get()
  @RequirePermissions('products.read')
  @ApiOperation({ summary: 'List products, including drafts and archived records' })
  @ApiOkResponse({ description: 'Paginated administrative catalogue.' })
  list(@Query() query: AdminProductListQueryDto) {
    return this.products.listAdmin(query);
  }

  @Get(':id')
  @RequirePermissions('products.read')
  @ApiOperation({ summary: 'Get product detail for authorized staff' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Product data including private supplier costs.' })
  @ApiNotFoundResponse({ description: 'Product not found.' })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.products.getAdminById(id);
  }

  @Patch(':id')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Update product content, price and relations; type is immutable' })
  @ApiBody({ type: UpdateProductDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Updated product.' })
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: UpdateProductDto,
  ) {
    return this.products.update(id, input);
  }

  @Post(':id/publish')
  @RequirePermissions('products.publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a product after catalog validation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Published product.' })
  publish(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.products.applyLifecycle(id, { action: ProductLifecycleAction.PUBLISH });
  }

  @Post(':id/unpublish')
  @RequirePermissions('products.publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Return a product to draft and hide it publicly' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Unpublished product.' })
  unpublish(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.products.applyLifecycle(id, { action: ProductLifecycleAction.UNPUBLISH });
  }

  @Post(':id/archive')
  @RequirePermissions('products.archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a product without deleting historical references' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Archived product.' })
  archive(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.products.applyLifecycle(id, { action: ProductLifecycleAction.ARCHIVE });
  }

  @Post(':id/images')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Add product image metadata; uploads are not supported' })
  @ApiBody({ type: CreateImageDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ description: 'Created URL-based image metadata.' })
  createImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: CreateImageDto,
  ) {
    return this.products.createImage(id, input);
  }

  @Patch(':id/images/reorder')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Set product image order' })
  @ApiBody({ type: ReorderImagesDto })
  reorderImages(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: ReorderImagesDto,
  ) {
    return this.products.reorderImages(id, input);
  }

  @Patch(':id/images/:imageId')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Update product image metadata' })
  @ApiBody({ type: UpdateImageDto })
  updateImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
    @Body() input: UpdateImageDto,
  ) {
    return this.products.updateImage(id, imageId, input);
  }

  @Delete(':id/images/:imageId')
  @RequirePermissions('products.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete product image metadata' })
  deleteImage(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('imageId', new ParseUUIDPipe({ version: '4' })) imageId: string,
  ) {
    return this.products.deleteImage(id, imageId);
  }
}
