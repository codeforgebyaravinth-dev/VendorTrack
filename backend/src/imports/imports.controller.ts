import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { ImportsService } from './imports.service';

@ApiTags('Bulk Excel & CSV Imports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('imports')
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Post(':type/preview')
  @RequirePermissions('canBulkImport')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  preview(
    @Param('type') type: string,
    @UploadedFile() file: Express.Multer.File,
    @Query('sheetName') sheetName?: string,
  ) {
    return this.importsService.preview(type, file, sheetName);
  }

  @Post(':type')
  @RequirePermissions('canBulkImport')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  enqueue(
    @Param('type') type: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
    @Query('sheetName') sheetName?: string,
  ) {
    return this.importsService.enqueue(type, file, user.id, sheetName);
  }

  @Get()
  @RequirePermissions('canView')
  findAll() {
    return this.importsService.findAll();
  }

  @Get(':id')
  @RequirePermissions('canView')
  findOne(@Param('id') id: string) {
    return this.importsService.findOne(id);
  }

  @Get(':id/errors')
  @RequirePermissions('canView')
  async downloadErrors(@Param('id') id: string, @Res() res: Response) {
    const buffer = await this.importsService.exportJobErrorsExcel(id);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="vendortrack-import-errors-${id.slice(0, 8)}.xlsx"`,
    );
    res.send(buffer);
  }
}
