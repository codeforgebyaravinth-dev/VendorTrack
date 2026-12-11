import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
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
import { AttachmentsService } from './attachments.service';

@ApiTags('Attachments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post('upload')
  @RequirePermissions('canView')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB per bill/order photo
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        purchaseId: { type: 'string' },
        orderId: { type: 'string' },
        receiptId: { type: 'string' },
      },
    },
  })
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('purchaseId') purchaseId: string | undefined,
    @Body('orderId') orderId: string | undefined,
    @Body('receiptId') receiptId: string | undefined,
    @CurrentUser() user: User,
  ) {
    return this.attachmentsService.upload({
      file,
      uploadedById: user.id,
      purchaseId,
      orderId,
      receiptId,
    });
  }

  @Get(':id/url')
  @RequirePermissions('canView')
  getSignedUrl(@Param('id') id: string) {
    return this.attachmentsService.getSignedUrl(id);
  }

  @Get(':id/file')
  @RequirePermissions('canView')
  async downloadFile(@Param('id') id: string, @Res() res: Response) {
    const { stream, mimeType, originalName, sizeBytes } =
      await this.attachmentsService.getFileStream(id);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', String(sizeBytes));
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(originalName)}"`,
    );
    stream.pipe(res);
  }

  @Delete(':id')
  @RequirePermissions('canEditPurchase')
  remove(@Param('id') id: string) {
    return this.attachmentsService.remove(id);
  }
}
