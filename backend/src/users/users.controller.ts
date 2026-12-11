import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import {
  CreateUserDto,
  ResetPasswordDto,
  UpdateSelfProfileDto,
  UpdateUserDto,
} from './dto/user.dto';
import { UsersService } from './users.service';

@ApiTags('Users & Staff Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions('isAdmin')
  findAll() {
    return this.usersService.findAll();
  }

  @Get('storage-stats')
  @RequirePermissions('isAdmin')
  getStorageStats() {
    return this.usersService.getStorageStats();
  }

  @Patch('me/profile')
  updateSelfProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateSelfProfileDto,
  ) {
    return this.usersService.updateSelfProfile(user.id, dto);
  }

  @Get(':id')
  @RequirePermissions('isAdmin')
  findOneDetail(@Param('id') id: string) {
    return this.usersService.findOneDetail(id);
  }

  @Post()
  @RequirePermissions('isAdmin')
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('isAdmin')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Post(':id/photo')
  @RequirePermissions('isAdmin')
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
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.usersService.uploadPhoto(id, file);
  }

  @Get(':id/photo')
  @RequirePermissions('canView')
  async getPhoto(@Param('id') id: string, @Res() res: Response) {
    const { stream, mimeType } = await this.usersService.getPhotoStream(id);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    stream.pipe(res);
  }

  @Delete(':id/photo')
  @RequirePermissions('isAdmin')
  removePhoto(@Param('id') id: string) {
    return this.usersService.removePhoto(id);
  }

  @Delete(':id')
  @RequirePermissions('isAdmin')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.usersService.remove(id, user.id);
  }

  @Post(':id/revoke-sessions')
  @RequirePermissions('isAdmin')
  revokeSessions(@Param('id') id: string) {
    return this.usersService.revokeSessions(id);
  }

  @Patch(':id/password')
  @RequirePermissions('isAdmin')
  resetPassword(@Param('id') id: string, @Body() dto: ResetPasswordDto) {
    return this.usersService.resetPassword(id, dto);
  }
}
