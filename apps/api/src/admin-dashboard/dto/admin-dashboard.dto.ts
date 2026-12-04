import { ApiProperty } from '@nestjs/swagger';
import type { OrderStatus, PaymentStatus } from '../../generated/prisma/enums.js';

export class AdminDashboardStatsDto {
  @ApiProperty()
  customerCount!: number;

  @ApiProperty()
  totalProducts!: number;

  @ApiProperty()
  publishedProducts!: number;

  @ApiProperty()
  draftProducts!: number;

  @ApiProperty()
  archivedProducts!: number;

  @ApiProperty()
  totalOrders!: number;

  @ApiProperty()
  pendingPaymentOrders!: number;

  @ApiProperty()
  paidOrders!: number;

  @ApiProperty()
  pendingBookingConfirmations!: number;
}

export class AdminDashboardRevenueDto {
  @ApiProperty({ example: 'TOM' })
  currencyCode!: string;

  @ApiProperty({ description: 'Exact decimal-string integer in the currency minor unit.' })
  amount!: string;
}

export class AdminDashboardOrderDto {
  @ApiProperty({ format: 'uuid' })
  orderId!: string;

  @ApiProperty()
  orderReference!: string;

  @ApiProperty()
  customerName!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ enum: ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'] })
  status!: OrderStatus;

  @ApiProperty({ enum: ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', null], nullable: true })
  paymentStatus!: PaymentStatus | null;

  @ApiProperty({ description: 'Exact decimal-string integer in the order currency unit.' })
  totalAmount!: string;

  @ApiProperty({ example: 'TOM' })
  currencyCode!: string;
}

export class AdminDashboardCustomerDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;
}

export class AdminDashboardOverviewDto {
  @ApiProperty({ type: AdminDashboardStatsDto })
  stats!: AdminDashboardStatsDto;

  @ApiProperty({ type: [AdminDashboardRevenueDto] })
  revenueByCurrency!: AdminDashboardRevenueDto[];

  @ApiProperty({ type: [AdminDashboardOrderDto] })
  recentOrders!: AdminDashboardOrderDto[];

  @ApiProperty({ type: [AdminDashboardCustomerDto] })
  recentCustomers!: AdminDashboardCustomerDto[];
}
