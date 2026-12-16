import { Module } from '@nestjs/common';
import { PurchasesModule } from '../purchases/purchases.module';
import { TrashController } from './trash.controller';
import { TrashService } from './trash.service';

@Module({
  imports: [PurchasesModule],
  controllers: [TrashController],
  providers: [TrashService],
})
export class TrashModule {}
