import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntryMode, OrderStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty()
  @IsString()
  productId: string;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0.001)
  orderedQty: number;

  @ApiPropertyOptional({ default: 'pcs' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  expectedPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateOrderDto {
  @ApiPropertyOptional({ enum: EntryMode, default: EntryMode.ITEM_WISE })
  @IsOptional()
  @IsEnum(EntryMode)
  entryMode?: EntryMode;

  @ApiProperty()
  @IsString()
  vendorId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  orderDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expectedDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ type: [CreateOrderItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items?: CreateOrderItemDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clientMutationId?: string;
}

export class ReceiveOrderItemDto {
  @ApiProperty()
  @IsString()
  orderItemId: string;

  @ApiProperty({ example: 40 })
  @IsNumber()
  @Min(0.001)
  quantityReceived: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;
}

export class ReceiveOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  receivedDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description:
      'Set true to mark the entire order RECEIVED (especially for IMAGE_NOTE orders or closing short deliveries)',
  })
  @IsOptional()
  @IsBoolean()
  markComplete?: boolean;

  @ApiPropertyOptional({
    description:
      'When true and item unitPrice is provided (or expectedPrice exists), also records Purchase entries automatically',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  createPurchases?: boolean;

  @ApiPropertyOptional({ type: [ReceiveOrderItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveOrderItemDto)
  items?: ReceiveOrderItemDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clientMutationId?: string;
}

export class UpdateOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  orderDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expectedDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class AddOrderItemsDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export interface OrderFilterQuery {
  status?: OrderStatus;
  vendorId?: string;
  entryMode?: EntryMode;
  search?: string;
  overdueOnly?: boolean;
  page?: number;
  limit?: number;
  paginated?: boolean;
}
