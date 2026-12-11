import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { ProductsModule } from '../products/products.module';
import { PurchasesModule } from '../purchases/purchases.module';
import { VendorsModule } from '../vendors/vendors.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [VendorsModule, ProductsModule, PurchasesModule, OrdersModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
