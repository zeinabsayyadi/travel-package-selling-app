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
  CreateSupplierDto,
  SupplierLifecycleDto,
  SupplierListQueryDto,
  UpdateSupplierDto,
} from './dto/supplier.dto.js';
import { SuppliersService } from './suppliers.service.js';

@ApiTags('Admin suppliers')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@Controller('admin/suppliers')
export class AdminSuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Post()
  @RequirePermissions('suppliers.manage')
  @ApiOperation({ summary: 'Create a supplier in pending status' })
  @ApiBody({ type: CreateSupplierDto })
  @ApiCreatedResponse({
    description: 'Created supplier. Contact and administrative data are private.',
  })
  create(@Body() input: CreateSupplierDto) {
    return this.suppliers.create(input);
  }

  @Get()
  @RequirePermissions('suppliers.read')
  @ApiOperation({ summary: 'List suppliers, including private operational fields' })
  @ApiOkResponse({ description: 'Paginated supplier list for authorized staff.' })
  list(@Query() query: SupplierListQueryDto) {
    return this.suppliers.list(query);
  }

  @Get(':id')
  @RequirePermissions('suppliers.read')
  @ApiOperation({ summary: 'Get supplier detail for authorized staff' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    description: 'Supplier detail, including private contact and administrative notes.',
  })
  @ApiNotFoundResponse({ description: 'Supplier not found.' })
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.suppliers.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('suppliers.manage')
  @ApiOperation({ summary: 'Update supplier and private contact data' })
  @ApiBody({ type: UpdateSupplierDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: UpdateSupplierDto,
  ) {
    return this.suppliers.update(id, input);
  }

  @Patch(':id/status')
  @RequirePermissions('suppliers.manage')
  @ApiOperation({ summary: 'Activate, suspend, archive, or return a supplier to pending state' })
  @ApiBody({ type: SupplierLifecycleDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Updated supplier lifecycle state.' })
  lifecycle(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() input: SupplierLifecycleDto,
  ) {
    return this.suppliers.applyLifecycle(id, input);
  }
}
