import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SyncPushDto } from './dto/sync.dto';
import { SyncService } from './sync.service';

@ApiTags('Offline Sync')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('pull')
  @RequirePermissions('canView')
  @ApiQuery({ name: 'since', required: false })
  pull(@Query('since') since?: string) {
    return this.syncService.pull(since);
  }

  @Post('push')
  @RequirePermissions('canView')
  push(@Body() dto: SyncPushDto, @CurrentUser() user: User) {
    return this.syncService.push(dto, user);
  }
}
