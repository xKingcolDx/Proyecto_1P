import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PaginationDto } from '../../../common/dto/pagination.dto';

/** Filtros de GET /solicitudes (todos opcionales, combinables). */
export class FiltrosSolicitudDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'En proceso', description: 'Nombre del estado' })
  @IsOptional() @IsString()
  estado?: string;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional() @Type(() => Number) @IsInt()
  estadoId?: number;

  @ApiPropertyOptional({ example: 'Alta' })
  @IsOptional() @IsString()
  prioridad?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt()
  categoriaId?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt()
  clienteId?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt()
  sedeId?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt()
  tecnicoId?: number;

  @ApiPropertyOptional({ description: 'Texto en código, descripción, equipo o cliente' })
  @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Alias de search' })
  @IsOptional() @IsString()
  q?: string;

  @ApiPropertyOptional({ example: '2026-01-01' }) @IsOptional() @IsString()
  fechaDesde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' }) @IsOptional() @IsString()
  fechaHasta?: string;

  @ApiPropertyOptional({ description: 'Solo solicitudes abiertas con plazo vencido' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  vencidas?: boolean;
}
