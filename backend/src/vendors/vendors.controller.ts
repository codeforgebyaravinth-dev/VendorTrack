import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CreateVendorDto, UpdateVendorDto } from './dto/vendor.dto';
import { VendorsService } from './vendors.service';

@ApiTags('Vendors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('vendors')
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Get()
  @RequirePermissions('canView')
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'activeOnly', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'paginated', required: false })
  findAll(
    @Query('search') search?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('paginated') paginated?: string,
  ) {
    return paginated === 'true'
      ? this.vendorsService.findAllPaginated(
          search,
          activeOnly === 'true',
          Number(page) || 1,
          Number(limit) || 50,
        )
      : this.vendorsService.findAll(search, activeOnly === 'true');
  }

  @Get(':id')
  @RequirePermissions('canView')
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOneDetail(id);
  }

  @Post()
  @RequirePermissions('canManageCatalog')
  create(@Body() dto: CreateVendorDto, @CurrentUser() user: User) {
    return this.vendorsService.create(dto, user.id);
  }

  @Patch(':id')
  @RequirePermissions('canManageCatalog')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateVendorDto,
    @CurrentUser() user: User,
  ) {
    return this.vendorsService.update(id, dto, user.id);
  }

  @Delete(':id')
  @RequirePermissions('canManageCatalog')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.vendorsService.remove(id, user.id);
  }
}
