import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntryMode, PurchaseRecordType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreatePurchaseDto {
  @ApiPropertyOptional({ enum: EntryMode, default: EntryMode.ITEM_WISE })
  @IsOptional()
  @IsEnum(EntryMode)
  entryMode?: EntryMode;

  @ApiPropertyOptional({
    enum: PurchaseRecordType,
    default: PurchaseRecordType.PURCHASE,
  })
  @IsOptional()
  @IsEnum(PurchaseRecordType)
  recordType?: PurchaseRecordType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  batchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalPrice?: number;

  @ApiPropertyOptional({ example: '165/- 1gm +2% CD' })
  @IsOptional()
  @IsString()
  rawRateText?: string;

  @ApiPropertyOptional({ example: '2% CD' })
  @IsOptional()
  @IsString()
  discountNote?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  gstPercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  purchaseDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Client-generated UUID for offline sync idempotency',
  })
  @IsOptional()
  @IsString()
  clientMutationId?: string;
}

export class CreatePurchaseBillItemDto {
  @ApiProperty()
  @IsString()
  productId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rawRateText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  discountNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  gstPercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreatePurchaseBillDto {
  @ApiPropertyOptional({
    enum: PurchaseRecordType,
    default: PurchaseRecordType.PURCHASE,
  })
  @IsOptional()
  @IsEnum(PurchaseRecordType)
  recordType?: PurchaseRecordType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  purchaseDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [CreatePurchaseBillItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseBillItemDto)
  items: CreatePurchaseBillItemDto[];
}

export class UpdatePurchaseDto {
  @ApiPropertyOptional({ enum: EntryMode })
  @IsOptional()
  @IsEnum(EntryMode)
  entryMode?: EntryMode;

  @ApiPropertyOptional({ enum: PurchaseRecordType })
  @IsOptional()
  @IsEnum(PurchaseRecordType)
  recordType?: PurchaseRecordType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  totalPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rawRateText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  discountNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  gstPercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  purchaseDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export interface PurchaseFilterQuery {
  search?: string;
  vendorId?: string;
  productId?: string;
  entryMode?: EntryMode;
  recordType?: PurchaseRecordType;
  createdById?: string;
  needsDetails?: boolean;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
  paginated?: boolean;
}
