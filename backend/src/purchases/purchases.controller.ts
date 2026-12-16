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
import { EntryMode, PurchaseRecordType, User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import {
  CreatePurchaseBillDto,
  CreatePurchaseDto,
  UpdatePurchaseDto,
} from './dto/purchase.dto';
import { PurchasesService } from './purchases.service';

@ApiTags('Purchases')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get()
  @RequirePermissions('canView')
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'vendorId', required: false })
  @ApiQuery({ name: 'productId', required: false })
  @ApiQuery({ name: 'entryMode', required: false, enum: EntryMode })
  @ApiQuery({ name: 'recordType', required: false, enum: PurchaseRecordType })
  @ApiQuery({ name: 'createdById', required: false })
  @ApiQuery({ name: 'needsDetails', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'paginated', required: false })
  findAll(
    @Query('search') search?: string,
    @Query('vendorId') vendorId?: string,
    @Query('productId') productId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('recordType') recordType?: PurchaseRecordType,
    @Query('createdById') createdById?: string,
    @Query('needsDetails') needsDetails?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('paginated') paginated?: string,
  ) {
    const query = {
      search,
      vendorId,
      productId,
      entryMode,
      recordType,
      createdById,
      needsDetails: needsDetails === 'true',
      fromDate,
      toDate,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    };
    return paginated === 'true'
      ? this.purchasesService.findAllPaginated(query)
      : this.purchasesService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('canView')
  findOne(@Param('id') id: string) {
    return this.purchasesService.findOne(id);
  }

  @Post()
  @RequirePermissions('canCreatePurchase')
  create(@Body() dto: CreatePurchaseDto, @CurrentUser() user: User) {
    return this.purchasesService.create(dto, user.id);
  }

  @Post('bulk-bill')
  @RequirePermissions('canCreatePurchase')
  createBulkBill(
    @Body() dto: CreatePurchaseBillDto,
    @CurrentUser() user: User,
  ) {
    return this.purchasesService.createBulkBill(dto, user.id);
  }

  @Patch(':id')
  @RequirePermissions('canEditPurchase')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseDto,
    @CurrentUser() user: User,
  ) {
    return this.purchasesService.update(id, dto, user.id);
  }

  @Delete(':id')
  @RequirePermissions('canDeletePurchase')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.purchasesService.remove(id, user.id);
  }
}
