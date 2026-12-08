import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { SolicitudesService } from './solicitudes.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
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

@ApiTags('Solicitudes')
@Controller('solicitudes')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class SolicitudesController {
  constructor(private solicitudesService: SolicitudesService) {}

  @Post()
  @Roles(RoleNombre.CLIENTE, RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear nueva solicitud de servicio' })
  @ApiResponse({ status: 201, type: SolicitudResponseDto })
  @ApiResponse({ status: 404, description: 'Cliente/Sede/Categoría no encontrados' })
  @ApiResponse({ status: 403, description: 'No autorizado para este cliente' })
  async create(
    @Body() dto: CreateSolicitudDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SolicitudResponseDto> {
    return this.solicitudesService.create(dto, user);
  }

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar todas las solicitudes (admin/coordinador)' })
  @ApiResponse({ status: 200, description: 'Lista paginada de solicitudes' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'clienteId', required: false, type: Number })
  @ApiQuery({ name: 'sedeId', required: false, type: Number })
  @ApiQuery({ name: 'categoriaId', required: false, type: Number })
  @ApiQuery({ name: 'prioridad', required: false, type: String })
  @ApiQuery({ name: 'estadoId', required: false, type: Number })
  @ApiQuery({ name: 'tecnicoId', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'fechaDesde', required: false, type: String })
  @ApiQuery({ name: 'fechaHasta', required: false, type: String })
  async findAll(
    @Query() pagination: PaginationDto,
    @Query('clienteId') clienteId?: string,
    @Query('sedeId') sedeId?: string,
    @Query('categoriaId') categoriaId?: string,
    @Query('prioridad') prioridad?: string,
    @Query('estadoId') estadoId?: string,
    @Query('tecnicoId') tecnicoId?: string,
    @Query('search') search?: string,
    @Query('fechaDesde') fechaDesde?: string,
    @Query('fechaHasta') fechaHasta?: string,
  ) {
    return this.solicitudesService.findAll(pagination, {
      clienteId: clienteId ? parseInt(clienteId, 10) : undefined,
      sedeId: sedeId ? parseInt(sedeId, 10) : undefined,
      categoriaId: categoriaId ? parseInt(categoriaId, 10) : undefined,
      prioridad,
      estadoId: estadoId ? parseInt(estadoId, 10) : undefined,
      tecnicoId: tecnicoId ? parseInt(tecnicoId, 10) : undefined,
      search,
      fechaDesde,
      fechaHasta,
    });
  }

  @Get('mis-solicitudes')
  @Roles(RoleNombre.CLIENTE, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Listar mis solicitudes (cliente/técnico)' })
  @ApiResponse({ status: 200, description: 'Lista paginada de mis solicitudes' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  async getMisSolicitudes(
    @Query() pagination: PaginationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.solicitudesService.getMisSolicitudes(user, pagination);
  }

  @Get('codigo/:codigo')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener solicitud por código' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 404, description: 'Solicitud no encontrada' })
  async findByCodigo(@Param('codigo') codigo: string): Promise<SolicitudResponseDto> {
    return this.solicitudesService.findByCodigo(codigo);
  }

  @Get(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener solicitud por ID' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 404, description: 'Solicitud no encontrada' })
  async findOne(@Param('id') id: string): Promise<SolicitudResponseDto> {
    return this.solicitudesService.findOne(parseInt(id, 10));
  }

  @Put(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Actualizar solicitud (solo si está pendiente/asignada)' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 400, description: 'No se puede modificar en estado actual' })
  @ApiResponse({ status: 404, description: 'Solicitud no encontrada' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateSolicitudDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SolicitudResponseDto> {
    return this.solicitudesService.update(parseInt(id, 10), dto, user);
  }

  @Put(':id/estado')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Cambiar estado de la solicitud' })
  @ApiResponse({ status: 200, type: SolicitudResponseDto })
  @ApiResponse({ status: 400, description: 'Transición de estado inválida' })
  @ApiResponse({ status: 404, description: 'Solicitud/Estado no encontrados' })
  async cambiarEstado(
    @Param('id') id: string,
    @Body() dto: CambiarEstadoDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<SolicitudResponseDto> {
    return this.solicitudesService.cambiarEstado(parseInt(id, 10), dto, user);
  }

  @Delete(':id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar solicitud (solo si está pendiente)' })
  @ApiResponse({ status: 200, description: 'Solicitud eliminada' })
  @ApiResponse({ status: 400, description: 'No se puede eliminar en estado actual' })
  @ApiResponse({ status: 404, description: 'Solicitud no encontrada' })
  async delete(@Param('id') id: string): Promise<{ message: string }> {
    return this.solicitudesService.delete(parseInt(id, 10));
  }
}