import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from './prisma.service';

@Injectable()
export class BootstrapSeedService implements OnModuleInit {
  private readonly logger = new Logger(BootstrapSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const userCount = await this.prisma.user.count();
      if (userCount > 0) {
        return;
      }

      const email = (
        process.env.SEED_ADMIN_EMAIL || 'admin@vendortrack.local'
      )
        .trim()
        .toLowerCase();
      const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
      const fullName = (process.env.SEED_ADMIN_NAME || 'Puneet Admin').trim();
      const passwordHash = await bcrypt.hash(password, 10);

      await this.prisma.user.create({
        data: {
          email,
          fullName,
          employeeCode: 'EMP-001',
          designation: 'Owner / Administrator',
          department: 'Management',
          deviceName: 'Owner Server + Mobile',
          passwordHash,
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
        },
      });

      this.logger.log(`Auto-bootstrapped initial Admin account: ${email}`);
    } catch (err) {
      this.logger.warn(
        `Skipped initial Admin auto-bootstrap check: ${(err as Error).message}`,
      );
    }
  }
}
