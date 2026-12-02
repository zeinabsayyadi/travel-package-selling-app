import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  ArrayMaxSize,
  ArrayUnique,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PackageComponentType } from '../../generated/prisma/enums.js';

const trimText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePackageComponentDto {
  @ApiProperty({ enum: PackageComponentType })
  @IsEnum(PackageComponentType)
  componentType!: PackageComponentType;

  @ApiProperty({ maxLength: 180 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @ApiPropertyOptional()
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  providerId?: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity?: number;

  @ApiProperty({ default: true })
  @IsBoolean()
  isIncluded = true;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  itineraryDayId?: string | null;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$' })
  @ValidateIf(
    (input: CreatePackageComponentDto) =>
      !input.isIncluded || input.separatePriceAmount !== undefined,
  )
  @IsString()
  @Matches(/^\d{1,19}$/)
  separatePriceAmount?: string;

  @ApiPropertyOptional({ example: 'TOM', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @ValidateIf(
    (input: CreatePackageComponentDto) =>
      !input.isIncluded || input.separatePriceCurrency !== undefined,
  )
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  separatePriceCurrency?: string;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  supplierCostAmount?: string | null;

  @ApiPropertyOptional({ example: 'USD', minLength: 3, maxLength: 3, nullable: true })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  supplierCurrencyCode?: string | null;

  @ApiPropertyOptional({ description: 'Private notes for administrators only.' })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  administrativeNotes?: string;
}

export class UpdatePackageComponentDto {
  @ApiPropertyOptional({ enum: PackageComponentType })
  @IsOptional()
  @IsEnum(PackageComponentType)
  componentType?: PackageComponentType;

  @ApiPropertyOptional({ maxLength: 180 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  providerId?: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isIncluded?: boolean;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  itineraryDayId?: string | null;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  separatePriceAmount?: string;

  @ApiPropertyOptional({ example: 'TOM', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  separatePriceCurrency?: string;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  supplierCostAmount?: string | null;

  @ApiPropertyOptional({ example: 'USD', minLength: 3, maxLength: 3, nullable: true })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  supplierCurrencyCode?: string | null;

  @ApiPropertyOptional({ description: 'Private notes for administrators only.' })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  administrativeNotes?: string | null;
}

export class CreateItineraryDayDto {
  @ApiProperty({ maxLength: 180 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @ApiPropertyOptional()
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;
}

export class UpdateItineraryDayDto extends PartialType(CreateItineraryDayDto) {}

export class ReorderPackageItemsDto {
  @ApiProperty({ type: [String], format: 'uuid', maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  itemIds!: string[];
}
