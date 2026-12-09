import {
  Controller,
  Get,
  Put,
  Param,
  Query,
  Body,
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
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RoleNombre } from '../../modules/usuarios/enums/role-nombre.enum';
import type { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificacionesService } from './notificaciones.service';
import { NotificacionResponseDto } from './dto/notificacion-response.dto';
import { MarcarLeidaDto } from './dto/marcar-leida.dto';

@ApiTags('Notificaciones')
@Controller('notificaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class NotificacionesController {
  constructor(private notificacionesService: NotificacionesService) {}

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar mis notificaciones con paginación y filtros' })
  @ApiResponse({ status: 200, description: 'Lista paginada de notificaciones' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'leida', required: false, type: Boolean })
  @ApiQuery({ name: 'tipo', required: false, type: String })
  async findAll(
    @CurrentUser('sub') userId: number,
    @Query() pagination: PaginationDto,
    @Query('leida') leida?: string,
    @Query('tipo') tipo?: string,
  ) {
    return this.notificacionesService.findAll(userId, pagination, {
      leida: leida !== undefined ? leida === 'true' : undefined,
      tipo,
    });
  }

  @Get('no-leidas/count')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Contar notificaciones no leídas' })
  @ApiResponse({ status: 200, schema: { example: { count: 5 } } })
  async contarNoLeidas(@CurrentUser('sub') userId: number) {
    return this.notificacionesService.contarNoLeidas(userId);
  }

  @Get(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener notificación por ID' })
  @ApiResponse({ status: 200, type: NotificacionResponseDto })
  @ApiResponse({ status: 404, description: 'Notificación no encontrada' })
  async findOne(
    @CurrentUser('sub') userId: number,
    @Param('id') id: string,
  ) {
    return this.notificacionesService.findOne(parseInt(id, 10), userId);
  }

  @Put(':id/leida')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Marcar notificación como leída/no leída' })
  @ApiResponse({ status: 200, type: NotificacionResponseDto })
  @ApiResponse({ status: 404, description: 'Notificación no encontrada' })
  async marcarLeida(
    @CurrentUser('sub') userId: number,
    @Param('id') id: string,
    @Body() dto: MarcarLeidaDto,
  ) {
    return this.notificacionesService.marcarLeida(parseInt(id, 10), userId);
  }

  @Put('todas-leidas')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar todas mis notificaciones como leídas' })
  @ApiResponse({ status: 200, schema: { example: { count: 10 } } })
  async marcarTodasLeidas(@CurrentUser('sub') userId: number) {
    return this.notificacionesService.marcarTodasLeidas(userId);
  }
}