import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { ImportsController } from './imports.controller';
import { ImportsProcessor } from './imports.processor';
import { ImportsService } from './imports.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'bulk-import' }),
    PurchasesModule,
  ],
  controllers: [ImportsController],
  providers: [ImportsService, ImportsProcessor],
})
export class ImportsModule {}
