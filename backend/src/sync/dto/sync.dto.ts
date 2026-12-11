import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { CreateOrderDto, ReceiveOrderDto } from '../../orders/dto/order.dto';
import { CreateProductDto } from '../../products/dto/product.dto';
import { CreatePurchaseDto } from '../../purchases/dto/purchase.dto';
import { CreateVendorDto } from '../../vendors/dto/vendor.dto';

export class SyncReceiveOrderMutation extends ReceiveOrderDto {
  @ApiProperty()
  @IsString()
  orderId: string;
}

export class SyncPushDto {
  @ApiPropertyOptional({ type: [CreateVendorDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVendorDto)
  vendors?: CreateVendorDto[];

  @ApiPropertyOptional({ type: [CreateProductDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductDto)
  products?: CreateProductDto[];

  @ApiPropertyOptional({ type: [CreatePurchaseDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseDto)
  purchases?: CreatePurchaseDto[];

  @ApiPropertyOptional({ type: [CreateOrderDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderDto)
  orders?: CreateOrderDto[];

  @ApiPropertyOptional({ type: [SyncReceiveOrderMutation] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncReceiveOrderMutation)
  orderReceipts?: SyncReceiveOrderMutation[];
}
