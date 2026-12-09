import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, MinLength, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class ReasignarDto {
  @ApiProperty({ example: 2, description: 'ID (tabla tecnicos) del nuevo técnico' })
  @IsInt()
  @Type(() => Number)
  tecnicoId: number;

  @ApiProperty({ example: 'El técnico anterior está con licencia médica', description: 'Justificación obligatoria' })
  @IsString()
  @MinLength(10)
  @MaxLength(250)
  motivo: string;
}
