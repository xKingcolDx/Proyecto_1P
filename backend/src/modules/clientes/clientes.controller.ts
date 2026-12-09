import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { ClientesService } from './clientes.service';
import { CreateClienteDto, UpdateClienteDto } from './dto/cliente.dto';

@ApiTags('Clientes')
@Controller('clientes')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ClientesController {
  constructor(private service: ClientesService) {}

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar clientes (paginado, búsqueda por razón social, RUC o correo)' })
  @ApiQuery({ name: 'q', required: false })
  findAll(@Query() p: PaginationDto, @Query('q') q?: string) {
    return this.service.findAll(p.page, p.limit, q);
  }

  @Get(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Crear cliente con su usuario de acceso y sede matriz' })
  @ApiResponse({ status: 409, description: 'RUC o correo duplicado' })
  create(@Body() dto: CreateClienteDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateClienteDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Desactivar cliente (baja lógica)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
