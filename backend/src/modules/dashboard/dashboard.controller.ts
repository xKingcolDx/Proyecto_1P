import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RoleNombre } from '../../modules/usuarios/enums/role-nombre.enum';
import type { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { DashboardService } from './dashboard.service';
import { DashboardFiltersDto } from './dto/dashboard-filters.dto';
import { DashboardResponseDto } from './dto/dashboard-response.dto';

@ApiTags('Dashboard')
@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('indicadores')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener indicadores del dashboard con filtros' })
  @ApiResponse({ status: 200, type: DashboardResponseDto })
  @ApiQuery({ name: 'fechaDesde', required: false, type: String, example: '2026-01-01' })
  @ApiQuery({ name: 'fechaHasta', required: false, type: String, example: '2026-12-31' })
  @ApiQuery({ name: 'rol', required: false, enum: RoleNombre })
  @ApiQuery({ name: 'clienteId', required: false, type: Number })
  @ApiQuery({ name: 'sedeId', required: false, type: Number })
  @ApiQuery({ name: 'tecnicoId', required: false, type: Number })
  @ApiQuery({ name: 'categoriaId', required: false, type: Number })
  @ApiQuery({ name: 'prioridad', required: false, type: String })
  async getIndicadores(
    @CurrentUser() user: JwtPayload,
    @Query() filters: DashboardFiltersDto,
  ): Promise<DashboardResponseDto> {
    return this.dashboardService.getIndicadores(filters, user.sub, user.rol);
  }

  @Get('resumen')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Resumen ejecutivo rápido (solo Admin/Coordinador)' })
  @ApiResponse({ status: 200 })
  async getResumen(
    @CurrentUser() user: JwtPayload,
    @Query() filters: DashboardFiltersDto,
  ) {
    const indicadores = await this.dashboardService.getIndicadores(filters, user.sub, user.rol);
    return indicadores.resumen;
  }

  @Get('carga-tecnicos')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Carga actual por técnico (solo Admin/Coordinador)' })
  @ApiResponse({ status: 200 })
  async getCargaTecnicos(
    @CurrentUser() user: JwtPayload,
    @Query('tecnicoId') tecnicoId?: string,
  ) {
    const filters = new DashboardFiltersDto();
    if (tecnicoId) filters.tecnicoId = parseInt(tecnicoId, 10);
    const indicadores = await this.dashboardService.getIndicadores(filters, user.sub, user.rol);
    return indicadores.cargaPorTecnico;
  }

  @Get('sla')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Cumplimiento SLA por prioridad (solo Admin/Coordinador)' })
  @ApiResponse({ status: 200 })
  async getSla(
    @CurrentUser() user: JwtPayload,
    @Query() filters: DashboardFiltersDto,
  ) {
    const indicadores = await this.dashboardService.getIndicadores(filters, user.sub, user.rol);
    return indicadores.slaCumplimiento;
  }

  @Get('vencimientos')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Próximos vencimientos (Admin/Coordinador/Técnico)' })
  @ApiResponse({ status: 200 })
  async getVencimientos(
    @CurrentUser() user: JwtPayload,
    @Query() filters: DashboardFiltersDto,
  ) {
    const indicadores = await this.dashboardService.getIndicadores(filters, user.sub, user.rol);
    return indicadores.vencimientos;
  }

  @Get('tendencia')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Evolución temporal últimos 6 meses (Admin/Coordinador)' })
  @ApiResponse({ status: 200 })
  async getTendencia(
    @CurrentUser() user: JwtPayload,
    @Query() filters: DashboardFiltersDto,
  ) {
    const indicadores = await this.dashboardService.getIndicadores(filters, user.sub, user.rol);
    return indicadores.tendenciaTemporal;
  }
}