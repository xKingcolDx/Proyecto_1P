import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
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
import { AsignacionesService } from './asignaciones.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import type { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { CreateAsignacionDto } from './dto/create-asignacion.dto';
import { AsignacionResponseDto } from './dto/asignacion-response.dto';
import { ReasignarDto } from './dto/reasignar.dto';

@ApiTags('Asignaciones')
@Controller('asignaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AsignacionesController {
  constructor(private asignacionesService: AsignacionesService) {}

  @Post()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Asignar técnico a una solicitud' })
  @ApiResponse({ status: 201, type: AsignacionResponseDto })
  @ApiResponse({ status: 404, description: 'Solicitud/Técnico no encontrados' })
  @ApiResponse({ status: 409, description: 'Solicitud ya asignada' })
  @ApiResponse({ status: 400, description: 'Técnico no disponible/sin especialidad/carga completa' })
  @ApiResponse({ status: 403, description: 'Solo admin/coordinador pueden asignar' })
  async create(
    @Body() dto: CreateAsignacionDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<AsignacionResponseDto> {
    return this.asignacionesService.create(dto, user);
  }

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar todas las asignaciones' })
  @ApiResponse({ status: 200, description: 'Lista paginada de asignaciones' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'tecnicoId', required: false, type: Number })
  @ApiQuery({ name: 'solicitudId', required: false, type: Number })
  @ApiQuery({ name: 'activa', required: false, type: Boolean })
  async findAll(
    @Query() pagination: PaginationDto,
    @Query('tecnicoId') tecnicoId?: string,
    @Query('solicitudId') solicitudId?: string,
    @Query('activa') activa?: string,
  ) {
    return this.asignacionesService.findAll(pagination, {
      tecnicoId: tecnicoId ? parseInt(tecnicoId, 10) : undefined,
      solicitudId: solicitudId ? parseInt(solicitudId, 10) : undefined,
      activa: activa !== undefined ? activa === 'true' : undefined,
    });
  }

  @Get('mis-asignaciones')
  @Roles(RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Obtener mis asignaciones activas (técnico)' })
  @ApiResponse({ status: 200, description: 'Lista paginada de mis asignaciones' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  async getMisAsignaciones(
    @Query() pagination: PaginationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.asignacionesService.getMisAsignaciones(user, pagination);
  }

  @Get('candidatos/:solicitudId')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Técnicos candidatos para una solicitud (especialidad, disponibilidad y carga)' })
  candidatos(@Param('solicitudId', ParseIntPipe) solicitudId: number) {
    return this.asignacionesService.candidatos(solicitudId);
  }

  @Get(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Obtener asignación por ID' })
  @ApiResponse({ status: 200, type: AsignacionResponseDto })
  @ApiResponse({ status: 404, description: 'Asignación no encontrada' })
  async findOne(@Param('id') id: string): Promise<AsignacionResponseDto> {
    return this.asignacionesService.findOne(parseInt(id, 10));
  }

  @Put(':id/reasignar')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Reasignar solicitud a otro técnico' })
  @ApiResponse({ status: 200, type: AsignacionResponseDto })
  @ApiResponse({ status: 404, description: 'Asignación/Técnico no encontrados' })
  @ApiResponse({ status: 400, description: 'Técnico no disponible/sin especialidad/carga completa' })
  async reasignar(
    @Param('id') id: string,
    @Body() dto: ReasignarDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<AsignacionResponseDto> {
    return this.asignacionesService.reasignar(parseInt(id, 10), dto.tecnicoId, dto.motivo, user);
  }

  @Delete(':id/desasignar')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Desasignar técnico (vuelve a Aprobada)' })
  @ApiResponse({ status: 200, description: 'Técnico desasignado' })
  @ApiResponse({ status: 400, description: 'Asignación no está activa' })
  @ApiResponse({ status: 404, description: 'Asignación no encontrada' })
  async desasignar(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<{ message: string }> {
    return this.asignacionesService.desasignar(parseInt(id, 10), user);
  }
}
