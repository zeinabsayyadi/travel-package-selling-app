import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export const bookingStatuses = [
  'PENDING',
  'SUPPLIER_CONTACTED',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
  'FAILED',
  'COMPLETED',
] as const;

export type BookingStatusValue = (typeof bookingStatuses)[number];

export class BookingListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: bookingStatuses })
  @IsOptional()
  @IsIn(bookingStatuses)
  status?: BookingStatusValue;
}

export class TransitionBookingDto {
  @ApiProperty({ enum: bookingStatuses })
  @IsIn(bookingStatuses)
  status!: BookingStatusValue;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  supplierReference?: string;
}

export class AddBookingNoteDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  supplierReference?: string;
}

export class AssignBookingSupplierDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  supplierId!: string;
}
