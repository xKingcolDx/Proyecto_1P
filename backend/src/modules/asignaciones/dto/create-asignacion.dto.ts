import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, MinLength, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAsignacionDto {
  @ApiProperty({ example: 1, description: 'ID de la solicitud' })
  @IsInt()
  @Type(() => Number)
  solicitudId: number;

  @ApiProperty({ example: 3, description: 'ID del técnico a asignar' })
  @IsInt()
  @Type(() => Number)
  tecnicoId: number;

  @ApiProperty({ example: 'Técnico especializado en redes disponible', description: 'Motivo de la asignación' })
  @IsString()
  @MinLength(5)
  @MaxLength(250)
  motivo: string;
}