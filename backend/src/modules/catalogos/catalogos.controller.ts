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
import { CatalogosService } from './catalogos.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../modules/auth/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleNombre } from '../../modules/usuarios/enums/role-nombre.enum';

// ===== ESPECIALIDADES =====
import { CreateEspecialidadDto } from './dto/create-especialidad.dto';
import { UpdateEspecialidadDto } from './dto/update-especialidad.dto';
import { EspecialidadResponseDto } from './dto/especialidad-response.dto';

// ===== CATEGORÍAS =====
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';
import { CategoriaResponseDto } from './dto/categoria-response.dto';

// ===== PRIORIDADES =====
import { CreatePrioridadDto } from './dto/create-prioridad.dto';
import { UpdatePrioridadDto } from './dto/update-prioridad.dto';
import { PrioridadResponseDto } from './dto/prioridad-response.dto';

// ===== ESTADOS =====
import { CreateEstadoDto } from './dto/create-estado.dto';
import { UpdateEstadoDto } from './dto/update-estado.dto';
import { EstadoResponseDto } from './dto/estado-response.dto';

// ===== PARÁMETROS =====
import { CreateParametroDto } from './dto/create-parametro.dto';
import { UpdateParametroDto } from './dto/update-parametro.dto';
import { ParametroResponseDto } from './dto/parametro-response.dto';

// ===== SEDES =====
import { CreateSedeDto } from './dto/create-sede.dto';
import { UpdateSedeDto } from './dto/update-sede.dto';
import { SedeResponseDto } from './dto/sede-response.dto';

@ApiTags('Catálogos')
@Controller('catalogos')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class CatalogosController {
  constructor(private catalogosService: CatalogosService) {}

  // ==================== ESPECIALIDADES ====================

  @Post('especialidades')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear especialidad' })
  @ApiResponse({ status: 201, type: EspecialidadResponseDto })
  @ApiResponse({ status: 409, description: 'La especialidad ya existe' })
  async createEspecialidad(@Body() dto: CreateEspecialidadDto): Promise<EspecialidadResponseDto> {
    return this.catalogosService.createEspecialidad(dto);
  }

  @Get('especialidades')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar especialidades con paginación y filtros' })
  @ApiResponse({ status: 200, description: 'Lista paginada de especialidades' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAllEspecialidades(
    @Query() pagination: PaginationDto,
    @Query('activo') activo?: string,
    @Query('search') search?: string,
  ) {
    return this.catalogosService.findAllEspecialidades(pagination, {
      activo: activo !== undefined ? activo === 'true' : undefined,
      search,
    });
  }

  @Get('especialidades/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener especialidad por ID' })
  @ApiResponse({ status: 200, type: EspecialidadResponseDto })
  @ApiResponse({ status: 404, description: 'Especialidad no encontrada' })
  async findOneEspecialidad(@Param('id') id: string): Promise<EspecialidadResponseDto> {
    return this.catalogosService.findOneEspecialidad(parseInt(id, 10));
  }

  @Put('especialidades/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar especialidad' })
  @ApiResponse({ status: 200, type: EspecialidadResponseDto })
  @ApiResponse({ status: 404, description: 'Especialidad no encontrada' })
  @ApiResponse({ status: 409, description: 'La especialidad ya existe' })
  async updateEspecialidad(
    @Param('id') id: string,
    @Body() dto: UpdateEspecialidadDto,
  ): Promise<EspecialidadResponseDto> {
    return this.catalogosService.updateEspecialidad(parseInt(id, 10), dto);
  }

  @Delete('especialidades/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar especialidad' })
  @ApiResponse({ status: 200, description: 'Especialidad eliminada' })
  @ApiResponse({ status: 400, description: 'Tiene categorías asociadas' })
  @ApiResponse({ status: 404, description: 'Especialidad no encontrada' })
  async deleteEspecialidad(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deleteEspecialidad(parseInt(id, 10));
  }

  // ==================== CATEGORÍAS ====================

  @Post('categorias')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear categoría de servicio' })
  @ApiResponse({ status: 201, type: CategoriaResponseDto })
  @ApiResponse({ status: 404, description: 'Especialidad no encontrada' })
  @ApiResponse({ status: 409, description: 'La categoría ya existe' })
  async createCategoria(@Body() dto: CreateCategoriaDto): Promise<CategoriaResponseDto> {
    return this.catalogosService.createCategoria(dto);
  }

  @Get('categorias')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar categorías con paginación y filtros' })
  @ApiResponse({ status: 200, description: 'Lista paginada de categorías' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({ name: 'especialidadId', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAllCategorias(
    @Query() pagination: PaginationDto,
    @Query('activo') activo?: string,
    @Query('especialidadId') especialidadId?: string,
    @Query('search') search?: string,
  ) {
    return this.catalogosService.findAllCategorias(pagination, {
      activo: activo !== undefined ? activo === 'true' : undefined,
      especialidadId: especialidadId ? parseInt(especialidadId, 10) : undefined,
      search,
    });
  }

  @Get('categorias/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener categoría por ID' })
  @ApiResponse({ status: 200, type: CategoriaResponseDto })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  async findOneCategoria(@Param('id') id: string): Promise<CategoriaResponseDto> {
    return this.catalogosService.findOneCategoria(parseInt(id, 10));
  }

  @Put('categorias/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar categoría' })
  @ApiResponse({ status: 200, type: CategoriaResponseDto })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  @ApiResponse({ status: 409, description: 'La categoría ya existe' })
  async updateCategoria(
    @Param('id') id: string,
    @Body() dto: UpdateCategoriaDto,
  ): Promise<CategoriaResponseDto> {
    return this.catalogosService.updateCategoria(parseInt(id, 10), dto);
  }

  @Delete('categorias/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar categoría' })
  @ApiResponse({ status: 200, description: 'Categoría eliminada' })
  @ApiResponse({ status: 400, description: 'Tiene solicitudes asociadas' })
  @ApiResponse({ status: 404, description: 'Categoría no encontrada' })
  async deleteCategoria(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deleteCategoria(parseInt(id, 10));
  }

  // ==================== PRIORIDADES ====================

  @Post('prioridades')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear prioridad' })
  @ApiResponse({ status: 201, type: PrioridadResponseDto })
  @ApiResponse({ status: 409, description: 'La prioridad u orden ya existe' })
  async createPrioridad(@Body() dto: CreatePrioridadDto): Promise<PrioridadResponseDto> {
    return this.catalogosService.createPrioridad(dto);
  }

  @Get('prioridades')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar prioridades' })
  @ApiResponse({ status: 200, description: 'Lista paginada de prioridades' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  async findAllPrioridades(
    @Query() pagination: PaginationDto,
    @Query('activo') activo?: string,
  ) {
    return this.catalogosService.findAllPrioridades(pagination, {
      activo: activo !== undefined ? activo === 'true' : undefined,
    });
  }

  @Get('prioridades/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener prioridad por ID' })
  @ApiResponse({ status: 200, type: PrioridadResponseDto })
  @ApiResponse({ status: 404, description: 'Prioridad no encontrada' })
  async findOnePrioridad(@Param('id') id: string): Promise<PrioridadResponseDto> {
    return this.catalogosService.findOnePrioridad(parseInt(id, 10));
  }

  @Put('prioridades/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar prioridad' })
  @ApiResponse({ status: 200, type: PrioridadResponseDto })
  @ApiResponse({ status: 404, description: 'Prioridad no encontrada' })
  @ApiResponse({ status: 409, description: 'La prioridad u orden ya existe' })
  async updatePrioridad(
    @Param('id') id: string,
    @Body() dto: UpdatePrioridadDto,
  ): Promise<PrioridadResponseDto> {
    return this.catalogosService.updatePrioridad(parseInt(id, 10), dto);
  }

  @Delete('prioridades/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar prioridad' })
  @ApiResponse({ status: 200, description: 'Prioridad eliminada' })
  @ApiResponse({ status: 400, description: 'Tiene solicitudes asociadas' })
  @ApiResponse({ status: 404, description: 'Prioridad no encontrada' })
  async deletePrioridad(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deletePrioridad(parseInt(id, 10));
  }

  // ==================== ESTADOS ====================

  @Post('estados')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear estado de solicitud' })
  @ApiResponse({ status: 201, type: EstadoResponseDto })
  @ApiResponse({ status: 409, description: 'El estado ya existe' })
  async createEstado(@Body() dto: CreateEstadoDto): Promise<EstadoResponseDto> {
    return this.catalogosService.createEstado(dto);
  }

  @Get('estados')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar estados' })
  @ApiResponse({ status: 200, description: 'Lista paginada de estados' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  async findAllEstados(
    @Query() pagination: PaginationDto,
    @Query('activo') activo?: string,
  ) {
    return this.catalogosService.findAllEstados(pagination, {
      activo: activo !== undefined ? activo === 'true' : undefined,
    });
  }

  @Get('estados/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener estado por ID' })
  @ApiResponse({ status: 200, type: EstadoResponseDto })
  @ApiResponse({ status: 404, description: 'Estado no encontrado' })
  async findOneEstado(@Param('id') id: string): Promise<EstadoResponseDto> {
    return this.catalogosService.findOneEstado(parseInt(id, 10));
  }

  @Put('estados/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar estado' })
  @ApiResponse({ status: 200, type: EstadoResponseDto })
  @ApiResponse({ status: 404, description: 'Estado no encontrado' })
  @ApiResponse({ status: 409, description: 'El estado ya existe' })
  async updateEstado(
    @Param('id') id: string,
    @Body() dto: UpdateEstadoDto,
  ): Promise<EstadoResponseDto> {
    return this.catalogosService.updateEstado(parseInt(id, 10), dto);
  }

  @Delete('estados/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar estado' })
  @ApiResponse({ status: 200, description: 'Estado eliminado' })
  @ApiResponse({ status: 400, description: 'Tiene solicitudes asociadas' })
  @ApiResponse({ status: 404, description: 'Estado no encontrado' })
  async deleteEstado(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deleteEstado(parseInt(id, 10));
  }

  // ==================== PARÁMETROS OPERATIVOS ====================

  @Post('parametros')
  @Roles(RoleNombre.ADMIN)
  @ApiOperation({ summary: 'Crear parámetro operativo' })
  @ApiResponse({ status: 201, type: ParametroResponseDto })
  @ApiResponse({ status: 409, description: 'La clave ya existe' })
  async createParametro(@Body() dto: CreateParametroDto): Promise<ParametroResponseDto> {
    return this.catalogosService.createParametro(dto);
  }

  @Get('parametros')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar parámetros operativos' })
  @ApiResponse({ status: 200, description: 'Lista paginada de parámetros' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAllParametros(
    @Query() pagination: PaginationDto,
    @Query('search') search?: string,
  ) {
    return this.catalogosService.findAllParametros(pagination, { search });
  }

  @Get('parametros/clave/:clave')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Obtener parámetro por clave' })
  @ApiResponse({ status: 200, type: ParametroResponseDto, description: 'Parámetro encontrado' })
  @ApiResponse({ status: 404, description: 'Parámetro no encontrado' })
  async findParametroByClave(@Param('clave') clave: string): Promise<ParametroResponseDto | null> {
    return this.catalogosService.findParametroByClave(clave);
  }

  @Get('parametros/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Obtener parámetro por ID' })
  @ApiResponse({ status: 200, type: ParametroResponseDto })
  @ApiResponse({ status: 404, description: 'Parámetro no encontrado' })
  async findOneParametro(@Param('id') id: string): Promise<ParametroResponseDto> {
    return this.catalogosService.findOneParametro(parseInt(id, 10));
  }

  @Put('parametros/:id')
  @Roles(RoleNombre.ADMIN)
  @ApiOperation({ summary: 'Actualizar parámetro' })
  @ApiResponse({ status: 200, type: ParametroResponseDto })
  @ApiResponse({ status: 404, description: 'Parámetro no encontrado' })
  @ApiResponse({ status: 409, description: 'La clave ya existe' })
  async updateParametro(
    @Param('id') id: string,
    @Body() dto: UpdateParametroDto,
  ): Promise<ParametroResponseDto> {
    return this.catalogosService.updateParametro(parseInt(id, 10), dto);
  }

  @Delete('parametros/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar parámetro' })
  @ApiResponse({ status: 200, description: 'Parámetro eliminado' })
  @ApiResponse({ status: 404, description: 'Parámetro no encontrado' })
  async deleteParametro(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deleteParametro(parseInt(id, 10));
  }

  // ==================== SEDES ====================

  @Post('sedes')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear sede de cliente' })
  @ApiResponse({ status: 201, type: SedeResponseDto })
  @ApiResponse({ status: 404, description: 'Cliente no encontrado' })
  @ApiResponse({ status: 409, description: 'La sede ya existe para este cliente' })
  async createSede(@Body() dto: CreateSedeDto): Promise<SedeResponseDto> {
    return this.catalogosService.createSede(dto);
  }

  @Get('sedes')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Listar sedes con paginación y filtros' })
  @ApiResponse({ status: 200, description: 'Lista paginada de sedes' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'clienteId', required: false, type: Number })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAllSedes(
    @Query() pagination: PaginationDto,
    @CurrentUser() user: JwtPayload,
    @Query('clienteId') clienteId?: string,
    @Query('activo') activo?: string,
    @Query('search') search?: string,
  ) {
    return this.catalogosService.findAllSedes(pagination, {
      clienteId: 
        // Un cliente solo ve sus propias sedes.
        user.rol === RoleNombre.CLIENTE ? (user.clienteId ?? -1) : clienteId ? parseInt(clienteId, 10) : undefined,
      activo: activo !== undefined ? activo === 'true' : undefined,
      search,
    });
  }

  @Get('sedes/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Obtener sede por ID' })
  @ApiResponse({ status: 200, type: SedeResponseDto })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  async findOneSede(@Param('id') id: string): Promise<SedeResponseDto> {
    return this.catalogosService.findOneSede(parseInt(id, 10));
  }

  @Put('sedes/:id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Actualizar sede' })
  @ApiResponse({ status: 200, type: SedeResponseDto })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  @ApiResponse({ status: 409, description: 'La sede ya existe para este cliente' })
  async updateSede(
    @Param('id') id: string,
    @Body() dto: UpdateSedeDto,
  ): Promise<SedeResponseDto> {
    return this.catalogosService.updateSede(parseInt(id, 10), dto);
  }

  @Delete('sedes/:id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar sede' })
  @ApiResponse({ status: 200, description: 'Sede eliminada' })
  @ApiResponse({ status: 400, description: 'Tiene solicitudes asociadas' })
  @ApiResponse({ status: 404, description: 'Sede no encontrada' })
  async deleteSede(@Param('id') id: string): Promise<{ message: string }> {
    return this.catalogosService.deleteSede(parseInt(id, 10));
  }
}