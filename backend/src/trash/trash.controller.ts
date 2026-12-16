import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { TrashService } from './trash.service';

@ApiTags('Trash & Restore')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('isAdmin')
@Controller('trash')
export class TrashController {
  constructor(private readonly trashService: TrashService) {}

  @Get()
  listTrash() {
    return this.trashService.listTrash();
  }

  @Post(':entityType/:id/restore')
  restore(
    @Param('entityType') entityType: string,
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.trashService.restore(entityType, id, user.id);
  }
}
