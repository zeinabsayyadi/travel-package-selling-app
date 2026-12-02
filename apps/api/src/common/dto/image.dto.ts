import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateImageDto {
  @ApiProperty({ format: 'uri', maxLength: 2048 })
  @Transform(trimText)
  @IsString()
  @MaxLength(2048)
  imageUrl!: string;

  @ApiProperty({ maxLength: 240, description: 'Meaningful Persian or localized alternative text.' })
  @Transform(trimText)
  @IsString()
  @MinLength(2)
  @MaxLength(240)
  altText!: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  caption?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  position?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class UpdateImageDto {
  @ApiPropertyOptional({ format: 'uri', maxLength: 2048 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string;

  @ApiPropertyOptional({ maxLength: 240 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(240)
  altText?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  caption?: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  position?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class ReorderImagesDto {
  @ApiProperty({ type: [String], format: 'uuid', maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  imageIds!: string[];
}
