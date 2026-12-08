import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class MarcarLeidaDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  leida: boolean;
}