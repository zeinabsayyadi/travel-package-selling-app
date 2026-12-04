import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export const orderStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'] as const;
export const paymentStatuses = ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED'] as const;
export const cancellationRequestStatuses = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export const orderSortFields = ['createdAt', 'totalAmount'] as const;
export const sortOrders = ['asc', 'desc'] as const;

export type OrderStatusInput = (typeof orderStatuses)[number];
export type PaymentStatusInput = (typeof paymentStatuses)[number];
export type CancellationRequestStatusInput = (typeof cancellationRequestStatuses)[number];
export type OrderSortField = (typeof orderSortFields)[number];
export type SortOrderInput = (typeof sortOrders)[number];

export class AdminOrderListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: orderStatuses })
  @IsOptional()
  @IsIn(orderStatuses)
  status?: OrderStatusInput;

  @ApiPropertyOptional({ enum: paymentStatuses })
  @IsOptional()
  @IsIn(paymentStatuses)
  paymentStatus?: PaymentStatusInput;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString({ strict: true })
  createdFrom?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString({ strict: true })
  createdTo?: string;

  @ApiPropertyOptional({ enum: orderSortFields, default: 'createdAt' })
  @IsOptional()
  @IsIn(orderSortFields)
  sortBy: OrderSortField = 'createdAt';

  @ApiPropertyOptional({ enum: sortOrders, default: 'desc' })
  @IsOptional()
  @IsIn(sortOrders)
  sortOrder: SortOrderInput = 'desc';
}

export class CancellationRequestListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: cancellationRequestStatuses, default: 'PENDING' })
  @IsOptional()
  @IsIn(cancellationRequestStatuses)
  status: CancellationRequestStatusInput = 'PENDING';
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: orderStatuses })
  @IsIn(orderStatuses)
  status!: OrderStatusInput;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class AddOrderNoteDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;
}

export class CreateCancellationRequestDto {
  @ApiProperty({ minLength: 1, maxLength: 1000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class DecideCancellationRequestDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  status!: 'APPROVED' | 'REJECTED';

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  decisionReason!: string;
}
