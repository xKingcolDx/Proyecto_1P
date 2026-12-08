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
import { UsuariosService } from './usuarios.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleNombre } from './enums/role-nombre.enum';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { UsuarioResponseDto } from './dto/usuario-response.dto';

@ApiTags('Usuarios')
@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UsuariosController {
  constructor(private usuariosService: UsuariosService) {}

  @Post()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear usuario (con perfil cliente/técnico según rol)' })
  @ApiResponse({ status: 201, type: UsuarioResponseDto })
  @ApiResponse({ status: 409, description: 'Email/RUC/Cédula ya registrados' })
  @ApiResponse({ status: 400, description: 'Datos incompletos para el rol' })
  async create(@Body() dto: CreateUsuarioDto): Promise<UsuarioResponseDto> {
    return this.usuariosService.create(dto);
  }

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar usuarios con paginación y filtros' })
  @ApiResponse({ status: 200, description: 'Lista paginada de usuarios' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'rol', required: false, enum: RoleNombre })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAll(
    @Query() pagination: PaginationDto,
    @Query('rol') rol?: RoleNombre,
    @Query('activo') activo?: string,
    @Query('search') search?: string,
  ) {
    return this.usuariosService.findAll(pagination, {
      rol,
      activo: activo !== undefined ? activo === 'true' : undefined,
      search,
    });
  }

  @Get('tecnicos-disponibles')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Obtener técnicos disponibles (opcionalmente por especialidad)' })
  @ApiResponse({ status: 200, type: [UsuarioResponseDto] })
  @ApiQuery({ name: 'especialidadId', required: false, type: Number })
  async getTecnicosDisponibles(@Query('especialidadId') especialidadId?: string) {
    return this.usuariosService.getTecnicosDisponibles(especialidadId ? parseInt(especialidadId, 10) : undefined);
  }

  @Get('clientes')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO)
  @ApiOperation({ summary: 'Obtener lista de clientes' })
  @ApiResponse({ status: 200, type: [UsuarioResponseDto] })
  async getClientes() {
    return this.usuariosService.getClientes();
  }

  @Get(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Obtener usuario por ID' })
  @ApiResponse({ status: 200, type: UsuarioResponseDto })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  async findOne(@Param('id') id: string): Promise<UsuarioResponseDto> {
    return this.usuariosService.findOne(parseInt(id, 10));
  }

  @Put(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar usuario' })
  @ApiResponse({ status: 200, type: UsuarioResponseDto })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  @ApiResponse({ status: 409, description: 'Email/RUC/Cédula ya registrados' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUsuarioDto,
  ): Promise<UsuarioResponseDto> {
    return this.usuariosService.update(parseInt(id, 10), dto);
  }

  @Delete(':id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar usuario' })
  @ApiResponse({ status: 200, description: 'Usuario eliminado' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  async delete(@Param('id') id: string): Promise<{ message: string }> {
    return this.usuariosService.delete(parseInt(id, 10));
  }
}