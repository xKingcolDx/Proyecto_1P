import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SolicitudesService } from './solicitudes.service';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import type { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { UpdateSolicitudDto } from './dto/update-solicitud.dto';
import { SolicitudResponseDto } from './dto/solicitud-response.dto';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { FiltrosSolicitudDto } from './dto/filtros-solicitud.dto';

const TODOS = [RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE];

@ApiTags('Solicitudes')
@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class SolicitudesController {
  constructor(private solicitudesService: SolicitudesService) {}

  @Post()
  @Roles(RoleNombre.CLIENTE, RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Registrar solicitud. La fecha límite se calcula con el SLA de la prioridad.' })
  @ApiResponse({ status: 201, type: SolicitudResponseDto })
  @ApiResponse({ status: 422, description: 'La sede no pertenece al cliente' })
  create(@Body() dto: CreateSolicitudDto, @CurrentUser() user: JwtPayload): Promise<SolicitudResponseDto> {
    return this.solicitudesService.create(dto, user);
  }

  @Get()
  @Roles(...TODOS)
  @ApiOperation({
    summary: 'Listar, filtrar y paginar solicitudes',
    description: 'El alcance depende del rol: el cliente ve sus solicitudes y el técnico las que tiene asignadas.',
  })
  @ApiResponse({ status: 200, description: 'Lista paginada { data, total, page, limit, totalPages }' })
  findAll(@Query() filtros: FiltrosSolicitudDto, @CurrentUser() user: JwtPayload) {
    return this.solicitudesService.findAll(filtros, user);
  }

  @Get('mis-solicitudes')
  @Roles(RoleNombre.CLIENTE, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Mis solicitudes (cliente: registradas; técnico: asignadas)' })
  getMisSolicitudes(@Query() filtros: FiltrosSolicitudDto, @CurrentUser() user: JwtPayload) {
    return this.solicitudesService.findAll(filtros, user);
  }

  @Get('codigo/:codigo')
  @Roles(...TODOS)
  @ApiOperation({ summary: 'Obtener solicitud por código' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  findByCodigo(@Param('codigo') codigo: string, @CurrentUser() user: JwtPayload): Promise<SolicitudResponseDto> {
    return this.solicitudesService.findByCodigo(codigo, user);
  }

  @Get(':id')
  @Roles(...TODOS)
  @ApiOperation({ summary: 'Detalle de la solicitud con historial de estados' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 403, description: 'La solicitud no pertenece al usuario' })
  @ApiResponse({ status: 404, description: 'Solicitud no encontrada' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload): Promise<SolicitudResponseDto> {
    return this.solicitudesService.findOne(id, user);
  }

  @Get(':id/historial')
  @Roles(...TODOS)
  @ApiOperation({ summary: 'Historial de estados (inalterable) de la solicitud' })
  async historial(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return (await this.solicitudesService.findOne(id, user)).historialEstados;
  }

  @Put(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Editar solicitud (solo en estado Registrada)' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSolicitudDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SolicitudResponseDto> {
    return this.solicitudesService.update(id, dto, user);
  }

  @Put(':id/estado')
  @Patch(':id/estado')
  @Roles(...TODOS)
  @ApiOperation({
    summary: 'Cambiar estado',
    description:
      'Valida la máquina de estados por rol. Resuelta/Cerrada exigen resolución; cancelar, pedir información y reabrir exigen comentario. Solo el administrador reabre una solicitud cerrada.',
  })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 403, description: 'El rol no puede hacer esa transición' })
  @ApiResponse({ status: 422, description: 'Transición inválida o falta resolución/comentario' })
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CambiarEstadoDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SolicitudResponseDto> {
    return this.solicitudesService.cambiarEstado(id, dto, user);
  }

  @Delete(':id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'No permitido: las solicitudes se cancelan, no se eliminan' })
  @ApiResponse({ status: 422, description: 'El historial es inalterable' })
  delete(@Param('id', ParseIntPipe) id: number): Promise<{ message: string }> {
    return this.solicitudesService.delete(id);
  }
}
