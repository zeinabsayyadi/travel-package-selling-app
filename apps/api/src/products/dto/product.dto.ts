import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsDefined,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ProductStatus, ProductType } from '../../generated/prisma/enums.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

const trimText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class FlightDetailsInputDto {
  @ApiProperty({ maxLength: 160 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  airline!: string;

  @ApiPropertyOptional({ maxLength: 24 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(24)
  flightNumber?: string;

  @ApiProperty({ example: 'IKA', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  originCode!: string;

  @ApiProperty({ example: 'THR', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  destinationCode!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  departureAt?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  arrivalAt?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @ApiPropertyOptional({ maxLength: 40 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  cabinClass?: string;

  @ApiPropertyOptional()
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  baggageInformation?: string;
}

export class AccommodationDetailsInputDto {
  @ApiProperty({ maxLength: 180 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  propertyName!: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lodgingType?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  starRating?: number;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guestCapacity?: number;

  @ApiPropertyOptional({ example: '14:00', pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$' })
  @IsOptional()
  @IsString()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @ApiPropertyOptional({ example: '12:00', pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d$' })
  @IsOptional()
  @IsString()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  amenities?: string[];
}

export class ActivityDetailsInputDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  activityType!: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @ApiPropertyOptional()
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  meetingLocation?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  includedServices?: string[];

  @ApiPropertyOptional({ type: [String], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  excludedServices?: string[];
}

export class TripPackageDetailsInputDto {
  @ApiProperty({ minimum: 1, maximum: 365 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays!: number;

  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  includedServices?: string[];

  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  excludedServices?: string[];
}

export class CreateProductDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  providerId!: string;

  @ApiProperty({ enum: ProductType })
  @IsEnum(ProductType)
  type!: ProductType;

  @ApiProperty({ maxLength: 180 })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/\S/)
  title!: string;

  @ApiProperty({ maxLength: 180, description: 'Lowercase ASCII URL slug.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @ApiPropertyOptional()
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiProperty({ type: String, pattern: '^\\d{1,19}$', example: '1500000' })
  @IsString()
  @Matches(/^\d{1,19}$/)
  sellingPriceAmount!: string;

  @ApiProperty({ example: 'TOM', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  sellingCurrencyCode!: string;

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
  supplierCostCurrency?: string | null;

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  destinationIds?: string[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ type: FlightDetailsInputDto })
  @ValidateIf(
    (input: CreateProductDto) => input.type === ProductType.FLIGHT || input.flight !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => FlightDetailsInputDto)
  flight?: FlightDetailsInputDto;

  @ApiPropertyOptional({ type: AccommodationDetailsInputDto })
  @ValidateIf(
    (input: CreateProductDto) =>
      input.type === ProductType.ACCOMMODATION || input.accommodation !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => AccommodationDetailsInputDto)
  accommodation?: AccommodationDetailsInputDto;

  @ApiPropertyOptional({ type: ActivityDetailsInputDto })
  @ValidateIf(
    (input: CreateProductDto) =>
      input.type === ProductType.ACTIVITY || input.activity !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => ActivityDetailsInputDto)
  activity?: ActivityDetailsInputDto;

  @ApiPropertyOptional({ type: TripPackageDetailsInputDto })
  @ValidateIf(
    (input: CreateProductDto) =>
      input.type === ProductType.TRIP_PACKAGE || input.tripPackage !== undefined,
  )
  @IsDefined()
  @ValidateNested()
  @Type(() => TripPackageDetailsInputDto)
  tripPackage?: TripPackageDetailsInputDto;
}

export class UpdateProductDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  providerId?: string;

  @ApiPropertyOptional({ maxLength: 180 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/\S/)
  title?: string;

  @ApiPropertyOptional({ maxLength: 180, description: 'Lowercase ASCII URL slug.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;

  @ApiPropertyOptional({ nullable: true })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  sellingPriceAmount?: string;

  @ApiPropertyOptional({ example: 'TOM', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  sellingCurrencyCode?: string;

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
  supplierCostCurrency?: string | null;

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  destinationIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ type: FlightDetailsInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => FlightDetailsInputDto)
  flight?: FlightDetailsInputDto;

  @ApiPropertyOptional({ type: AccommodationDetailsInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AccommodationDetailsInputDto)
  accommodation?: AccommodationDetailsInputDto;

  @ApiPropertyOptional({ type: ActivityDetailsInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ActivityDetailsInputDto)
  activity?: ActivityDetailsInputDto;

  @ApiPropertyOptional({ type: TripPackageDetailsInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TripPackageDetailsInputDto)
  tripPackage?: TripPackageDetailsInputDto;
}

export class ProductListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ProductType })
  @IsOptional()
  @IsEnum(ProductType)
  type?: ProductType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  destinationId?: string;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  minPrice?: string;

  @ApiPropertyOptional({ type: String, pattern: '^\\d{1,19}$' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,19}$/)
  maxPrice?: string;

  @ApiPropertyOptional({ example: 'TOM', minLength: 3, maxLength: 3 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currencyCode?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 365 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  minDurationDays?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 365 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  maxDurationDays?: number;

  @ApiPropertyOptional({ enum: ['createdAt', 'title', 'price'] })
  @IsOptional()
  @IsEnum(['createdAt', 'title', 'price'])
  sortBy: 'createdAt' | 'title' | 'price' = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc';
}

export class AdminProductListQueryDto extends ProductListQueryDto {
  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  providerId?: string;
}

export enum ProductLifecycleAction {
  PUBLISH = 'PUBLISH',
  UNPUBLISH = 'UNPUBLISH',
  ARCHIVE = 'ARCHIVE',
}

export class ProductLifecycleDto {
  @ApiProperty({ enum: ProductLifecycleAction })
  @IsEnum(ProductLifecycleAction)
  action!: ProductLifecycleAction;
}
