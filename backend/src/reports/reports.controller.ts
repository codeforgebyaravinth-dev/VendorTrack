import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { EntryMode, OrderStatus } from '@prisma/client';
import { Response } from 'express';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { ReportsService } from './reports.service';

@ApiTags('Reports & Bulk Exports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  private sendExcel(res: Response, buffer: Buffer, filename: string) {
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  private sendPdf(res: Response, buffer: Buffer, filename: string) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Get('all/excel')
  @RequirePermissions('canExport')
  async exportAllExcel(@Res() res: Response) {
    const buffer = await this.reportsService.exportAllMasterExcel();
    this.sendExcel(res, buffer, 'vendortrack-master-backup.xlsx');
  }

  @Get('vendors/excel')
  @RequirePermissions('canExport')
  @ApiQuery({ name: 'search', required: false })
  async exportVendorsExcel(
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportVendorsExcel(search);
    this.sendExcel(res, buffer, 'vendortrack-vendors.xlsx');
  }

  @Get('vendors/pdf')
  @RequirePermissions('canExport')
  @ApiQuery({ name: 'search', required: false })
  async exportVendorsPdf(
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportVendorsPdf(search);
    this.sendPdf(res, buffer, 'vendortrack-vendors.pdf');
  }

  @Get('products/excel')
  @RequirePermissions('canExport')
  @ApiQuery({ name: 'search', required: false })
  async exportProductsExcel(
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportProductsExcel(search);
    this.sendExcel(res, buffer, 'vendortrack-products-prices.xlsx');
  }

  @Get('products/pdf')
  @RequirePermissions('canExport')
  @ApiQuery({ name: 'search', required: false })
  async exportProductsPdf(
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportProductsPdf(search);
    this.sendPdf(res, buffer, 'vendortrack-products-prices.pdf');
  }

  @Get('purchases/excel')
  @RequirePermissions('canExport')
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'vendorId', required: false })
  @ApiQuery({ name: 'productId', required: false })
  @ApiQuery({ name: 'entryMode', required: false, enum: EntryMode })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  async exportPurchasesExcel(
    @Res() res: Response,
    @Query('search') search?: string,
    @Query('vendorId') vendorId?: string,
    @Query('productId') productId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const buffer = await this.reportsService.exportPurchasesExcel({
      search,
      vendorId,
      productId,
      entryMode,
      fromDate,
      toDate,
    });
    this.sendExcel(res, buffer, 'vendortrack-purchases.xlsx');
  }

  @Get('purchases/pdf')
  @RequirePermissions('canExport')
  async exportPurchasesPdf(
    @Res() res: Response,
    @Query('search') search?: string,
    @Query('vendorId') vendorId?: string,
    @Query('productId') productId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const buffer = await this.reportsService.exportPurchasesPdf({
      search,
      vendorId,
      productId,
      entryMode,
      fromDate,
      toDate,
    });
    this.sendPdf(res, buffer, 'vendortrack-purchases.pdf');
  }

  @Get('orders/excel')
  @RequirePermissions('canExport')
  async exportOrdersExcel(
    @Res() res: Response,
    @Query('status') status?: OrderStatus,
    @Query('vendorId') vendorId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportOrdersExcel({
      status,
      vendorId,
      entryMode,
      search,
    });
    this.sendExcel(res, buffer, 'vendortrack-orders.xlsx');
  }

  @Get('orders/pdf')
  @RequirePermissions('canExport')
  async exportOrdersPdf(
    @Res() res: Response,
    @Query('status') status?: OrderStatus,
    @Query('vendorId') vendorId?: string,
    @Query('entryMode') entryMode?: EntryMode,
    @Query('search') search?: string,
  ) {
    const buffer = await this.reportsService.exportOrdersPdf({
      status,
      vendorId,
      entryMode,
      search,
    });
    this.sendPdf(res, buffer, 'vendortrack-orders.pdf');
  }

  @Get('templates/:type')
  @RequirePermissions('canView')
  async downloadTemplate(@Param('type') type: string, @Res() res: Response) {
    const buffer = await this.reportsService.getImportTemplate(type);
    this.sendExcel(
      res,
      buffer,
      `vendortrack-${type.toLowerCase()}-template.xlsx`,
    );
  }
}
