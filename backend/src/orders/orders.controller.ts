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
import { EntryMode, OrderStatus, User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import {
  AddOrderItemsDto,
  CreateOrderDto,
  ReceiveOrderDto,
  UpdateOrderDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders & Receiving')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @RequirePermissions('canView')
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'vendorId', required: false })
  @ApiQuery({ name: 'entryMode', required: false, enum: EntryMode })
  @ApiQuery({ name: 'search', required: false })
  findAll(
    @Query('status') status?: OrderStatus,
    @Query('vendorId') vendorId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('search') search?: string,
  ) {
    return this.ordersService.findAll({ status, vendorId, entryMode, search });
  }

  @Get(':id')
  @RequirePermissions('canView')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @Post()
  @RequirePermissions('canCreateOrder')
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: User) {
    return this.ordersService.create(dto, user.id);
  }

  @Post(':id/receive')
  @RequirePermissions('canReceiveOrder')
  receive(
    @Param('id') id: string,
    @Body() dto: ReceiveOrderDto,
    @CurrentUser() user: User,
  ) {
    return this.ordersService.receive(id, dto, user.id);
  }

  @Patch(':id')
  @RequirePermissions('canCreateOrder')
  update(@Param('id') id: string, @Body() dto: UpdateOrderDto) {
    return this.ordersService.update(id, dto);
  }

  @Post(':id/items')
  @RequirePermissions('canCreateOrder')
  addItems(@Param('id') id: string, @Body() dto: AddOrderItemsDto) {
    return this.ordersService.addItems(id, dto);
  }

  @Patch(':id/cancel')
  @RequirePermissions('canCreateOrder')
  cancel(@Param('id') id: string) {
    return this.ordersService.cancel(id);
  }

  @Delete(':id')
  @RequirePermissions('canCreateOrder')
  remove(@Param('id') id: string) {
    return this.ordersService.remove(id);
  }
}
