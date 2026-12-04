import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import {
  AccessControlGuard,
  RequirePermissions,
  RequireRoles,
} from '../authorization/access-control.guard.js';
import { AdminDashboardOverviewDto } from './dto/admin-dashboard.dto.js';
import { AdminDashboardService } from './admin-dashboard.service.js';

@ApiTags('Admin dashboard')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiForbiddenResponse({ description: 'The current user lacks the required permission.' })
@UseGuards(AccessTokenGuard, AccessControlGuard)
@RequireRoles('ADMIN', 'SUPER_ADMIN')
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  @Get('overview')
  @RequirePermissions('dashboard.read')
  @ApiOperation({ summary: 'Read aggregate marketplace statistics for the admin dashboard' })
  @ApiOkResponse({
    type: AdminDashboardOverviewDto,
    description:
      'Bounded operational overview; paid revenue is grouped by currency and serialized exactly.',
  })
  overview(): Promise<AdminDashboardOverviewDto> {
    return this.dashboard.getOverview();
  }
}
