import { Global, Module } from '@nestjs/common';
import { BootstrapSeedService } from './bootstrap-seed.service';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, BootstrapSeedService],
  exports: [PrismaService],
})
export class PrismaModule {}
