import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { AttachmentsService } from '../attachments/attachments.service';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateUserDto, ResetPasswordDto, UpdateSelfProfileDto, UpdateUserDto } from './dto/user.dto';

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  employeeCode: true,
  designation: true,
  department: true,
  deviceName: true,
  address: true,
  emergencyContact: true,
  joinedAt: true,
  notes: true,
  avatarObjectKey: true,
  avatarMimeType: true,
  isActive: true,
  isAdmin: true,
  canView: true,
  canCreatePurchase: true,
  canEditPurchase: true,
  canDeletePurchase: true,
  canCreateOrder: true,
  canReceiveOrder: true,
  canManageCatalog: true,
  canExport: true,
  canBulkImport: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attachmentsService: AttachmentsService,
    private readonly realtime: RealtimeService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private serializeUser<
    T extends { avatarObjectKey?: string | null; avatarMimeType?: string | null },
  >(user: T) {
    const { avatarObjectKey, avatarMimeType: _mime, ...rest } = user;
    return {
      ...rest,
      hasPhoto: Boolean(avatarObjectKey),
    };
  }

  async findAll() {
    const users = await this.prisma.user.findMany({
      select: {
        ...USER_SELECT,
        _count: {
          select: {
            purchasesCreated: true,
            ordersCreated: true,
            receiptsCreated: true,
          },
        },
      },
      orderBy: { fullName: 'asc' },
    });

    return users.map((u) => this.serializeUser(u));
  }

  async findOneDetail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...USER_SELECT,
        _count: {
          select: {
            purchasesCreated: true,
            ordersCreated: true,
            receiptsCreated: true,
          },
        },
        purchasesCreated: {
          where: { deletedAt: null },
          orderBy: { purchaseDate: 'desc' },
          take: 15,
          select: {
            id: true,
            entryMode: true,
            purchaseDate: true,
            quantity: true,
            unit: true,
            unitPrice: true,
            totalPrice: true,
            notes: true,
            vendor: { select: { id: true, name: true } },
            product: { select: { id: true, name: true } },
          },
        },
        ordersCreated: {
          where: { deletedAt: null },
          orderBy: { orderDate: 'desc' },
          take: 15,
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            status: true,
            entryMode: true,
            notes: true,
            vendor: { select: { id: true, name: true } },
          },
        },
        receiptsCreated: {
          orderBy: { receivedDate: 'desc' },
          take: 15,
          select: {
            id: true,
            receivedDate: true,
            notes: true,
            markComplete: true,
            order: {
              select: {
                id: true,
                orderNumber: true,
                vendor: { select: { name: true } },
              },
            },
          },
        },
        refreshTokens: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            deviceId: true,
            createdAt: true,
            expiresAt: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Staff member not found');
    }

    return this.serializeUser(user);
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        employeeCode: dto.employeeCode?.trim() || null,
        designation: dto.designation?.trim() || null,
        department: dto.department?.trim() || null,
        deviceName: dto.deviceName?.trim() || null,
        address: dto.address?.trim() || null,
        emergencyContact: dto.emergencyContact?.trim() || null,
        joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : null,
        notes: dto.notes?.trim() || null,
        passwordHash,
        isAdmin: dto.isAdmin ?? false,
        canView: dto.canView ?? true,
        canCreatePurchase: dto.canCreatePurchase ?? true,
        canEditPurchase: dto.canEditPurchase ?? false,
        canDeletePurchase: dto.canDeletePurchase ?? false,
        canCreateOrder: dto.canCreateOrder ?? true,
        canReceiveOrder: dto.canReceiveOrder ?? true,
        canManageCatalog: dto.canManageCatalog ?? true,
        canExport: dto.canExport ?? true,
        canBulkImport: dto.canBulkImport ?? false,
      },
      select: USER_SELECT,
    });

    await this.auditService?.record({
      action: 'CREATE',
      entityType: 'USER',
      entityId: created.id,
      summary: `Created staff account "${created.fullName}" (${created.email})`,
    });

    await this.realtime.publishCompanyEvent('user.updated', {
      userId: created.id,
    });
    return this.serializeUser(created);
  }

  async update(id: string, dto: UpdateUserDto) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    let nextEmail: string | undefined;
    if (dto.email !== undefined) {
      nextEmail = dto.email.trim().toLowerCase();
      if (nextEmail !== existing.email) {
        const conflict = await this.prisma.user.findUnique({
          where: { email: nextEmail },
        });
        if (conflict) {
          throw new ConflictException('A user with this email already exists');
        }
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.employeeCode !== undefined
          ? { employeeCode: dto.employeeCode?.trim() || null }
          : {}),
        ...(dto.designation !== undefined
          ? { designation: dto.designation?.trim() || null }
          : {}),
        ...(dto.department !== undefined
          ? { department: dto.department?.trim() || null }
          : {}),
        ...(dto.deviceName !== undefined
          ? { deviceName: dto.deviceName?.trim() || null }
          : {}),
        ...(dto.address !== undefined
          ? { address: dto.address?.trim() || null }
          : {}),
        ...(dto.emergencyContact !== undefined
          ? { emergencyContact: dto.emergencyContact?.trim() || null }
          : {}),
        ...(dto.joinedAt !== undefined
          ? { joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isAdmin !== undefined ? { isAdmin: dto.isAdmin } : {}),
        ...(dto.canView !== undefined ? { canView: dto.canView } : {}),
        ...(dto.canCreatePurchase !== undefined
          ? { canCreatePurchase: dto.canCreatePurchase }
          : {}),
        ...(dto.canEditPurchase !== undefined
          ? { canEditPurchase: dto.canEditPurchase }
          : {}),
        ...(dto.canDeletePurchase !== undefined
          ? { canDeletePurchase: dto.canDeletePurchase }
          : {}),
        ...(dto.canCreateOrder !== undefined
          ? { canCreateOrder: dto.canCreateOrder }
          : {}),
        ...(dto.canReceiveOrder !== undefined
          ? { canReceiveOrder: dto.canReceiveOrder }
          : {}),
        ...(dto.canManageCatalog !== undefined
          ? { canManageCatalog: dto.canManageCatalog }
          : {}),
        ...(dto.canExport !== undefined ? { canExport: dto.canExport } : {}),
        ...(dto.canBulkImport !== undefined
          ? { canBulkImport: dto.canBulkImport }
          : {}),
      },
      select: USER_SELECT,
    });

    if (dto.isActive === false) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.auditService?.record({
      action: 'UPDATE',
      entityType: 'USER',
      entityId: id,
      summary: dto.isActive === false
        ? `Deactivated staff member "${updated.fullName}" & revoked tokens`
        : `Updated permissions/profile for "${updated.fullName}"`,
    });

    await this.realtime.publishCompanyEvent('user.updated', { userId: id });
    return this.serializeUser(updated);
  }

  async uploadPhoto(id: string, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Photo file is required');
    }
    if (!file.mimetype?.startsWith('image/')) {
      throw new BadRequestException('Staff photo must be an image file');
    }

    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const ext = path.extname(file.originalname || '.jpg').slice(0, 10) || '.jpg';
    const objectKey = `users/${id}/${randomUUID()}${ext}`;
    await this.attachmentsService.uploadRawObject(objectKey, file);

    if (existing.avatarObjectKey) {
      await this.attachmentsService.removeRawObject(existing.avatarObjectKey);
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        avatarObjectKey: objectKey,
        avatarMimeType: file.mimetype,
      },
      select: USER_SELECT,
    });

    await this.realtime.publishCompanyEvent('user.updated', { userId: id });
    return this.serializeUser(updated);
  }

  async getPhotoStream(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { avatarObjectKey: true, avatarMimeType: true },
    });
    if (!user || !user.avatarObjectKey) {
      throw new NotFoundException('Staff photo not found');
    }
    const stream = await this.attachmentsService.getRawObjectStream(
      user.avatarObjectKey,
    );
    return {
      stream,
      mimeType: user.avatarMimeType || 'image/jpeg',
    };
  }

  async removePhoto(id: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    if (existing.avatarObjectKey) {
      await this.attachmentsService.removeRawObject(existing.avatarObjectKey);
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: { avatarObjectKey: null, avatarMimeType: null },
      select: USER_SELECT,
    });
    await this.realtime.publishCompanyEvent('user.updated', { userId: id });
    return this.serializeUser(updated);
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            purchasesCreated: true,
            purchasesUpdated: true,
            ordersCreated: true,
            receiptsCreated: true,
            importJobs: true,
            attachments: true,
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const totalLinked =
      existing._count.purchasesCreated +
      existing._count.purchasesUpdated +
      existing._count.ordersCreated +
      existing._count.receiptsCreated +
      existing._count.importJobs +
      existing._count.attachments;

    if (totalLinked > 0) {
      throw new BadRequestException(
        'Cannot delete staff with existing records; deactivate the account instead.',
      );
    }

    if (existing.avatarObjectKey) {
      await this.attachmentsService.removeRawObject(existing.avatarObjectKey);
    }
    await this.prisma.user.delete({ where: { id } });
    await this.realtime.publishCompanyEvent('user.updated', {
      userId: id,
      deleted: true,
    });
    return { deleted: true, id };
  }

  async updateSelfProfile(userId: string, dto: UpdateSelfProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.address !== undefined
          ? { address: dto.address?.trim() || null }
          : {}),
        ...(dto.emergencyContact !== undefined
          ? { emergencyContact: dto.emergencyContact?.trim() || null }
          : {}),
      },
      select: USER_SELECT,
    });
    return this.serializeUser(updated);
  }

  async revokeSessions(id: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    const result = await this.prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.auditService?.record({
      action: 'STAFF_REVOKE',
      entityType: 'USER',
      entityId: id,
      summary: `Revoked ${result.count} active device session(s) for "${existing.fullName}"`,
    });
    return { revokedCount: result.count, id };
  }

  async resetPassword(id: string, dto: ResetPasswordDto) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash },
    });
    return { updated: true, id };
  }

  async getStorageStats() {
    const [attachments, vendors, products, purchases, orders, users] =
      await Promise.all([
        this.attachmentsService.getStorageStats(),
        this.prisma.vendor.count({ where: { deletedAt: null } }),
        this.prisma.product.count({ where: { deletedAt: null } }),
        this.prisma.purchase.count({ where: { deletedAt: null } }),
        this.prisma.order.count({ where: { deletedAt: null } }),
        this.prisma.user.count({ where: { isActive: true } }),
      ]);

    return {
      attachments,
      records: {
        activeUsers: users,
        vendors,
        products,
        purchases,
        orders,
      },
    };
  }
}
