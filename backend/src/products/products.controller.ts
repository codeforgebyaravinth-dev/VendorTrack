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
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import {
  CreateBrandDto,
  CreateProductDto,
  UpdateProductDto,
} from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products & Brands')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('brands')
  @RequirePermissions('canView')
  findAllBrands() {
    return this.productsService.findAllBrands();
  }

  @Post('brands')
  @RequirePermissions('canManageCatalog')
  createBrand(@Body() dto: CreateBrandDto) {
    return this.productsService.createBrand(dto);
  }

  @Get('overview-search')
  @RequirePermissions('canView')
  @ApiQuery({ name: 'q', required: true })
  overviewSearch(@Query('q') q: string) {
    return this.productsService.overviewSearch(q);
  }

  @Get()
  @RequirePermissions('canView')
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'activeOnly', required: false })
  findAll(
    @Query('search') search?: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.productsService.findAll(search, activeOnly === 'true');
  }

  @Get(':id')
  @RequirePermissions('canView')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Get(':id/price-history')
  @RequirePermissions('canView')
  getPriceHistory(@Param('id') id: string) {
    return this.productsService.getPriceHistory(id);
  }

  @Get(':id/vendor-comparison')
  @RequirePermissions('canView')
  getVendorComparison(@Param('id') id: string) {
    return this.productsService.getVendorPriceComparison(id);
  }

  @Post()
  @RequirePermissions('canManageCatalog')
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('canManageCatalog')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('canManageCatalog')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
