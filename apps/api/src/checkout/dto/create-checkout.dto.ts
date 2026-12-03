import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsUUID, Max, Min, ValidateNested } from 'class-validator';

export class CheckoutCartItemDto {
  @ApiProperty({ format: 'uuid', description: 'Existing cart item identifier.' })
  @IsUUID()
  cartItemId!: string;

  @ApiProperty({ minimum: 1, maximum: 99 })
  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;
}

export class CreateCheckoutDto {
  @ApiProperty({
    type: [CheckoutCartItemDto],
    description: 'Cart item identifiers and quantities as last reviewed by the customer.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CheckoutCartItemDto)
  items!: CheckoutCartItemDto[];
}
