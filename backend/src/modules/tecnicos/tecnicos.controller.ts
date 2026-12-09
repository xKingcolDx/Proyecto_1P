import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { TecnicosService } from './tecnicos.service';
import { CreateTecnicoDto, UpdateTecnicoDto } from './dto/tecnico.dto';

@ApiTags('Técnicos')
@Controller('tecnicos')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class TecnicosController {
  constructor(private service: TecnicosService) {}

  @Get()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  @ApiOperation({ summary: 'Listar técnicos con especialidades y carga actual' })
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
  @ApiOperation({ summary: 'Crear técnico con su usuario de acceso y especialidades' })
  @ApiResponse({ status: 409, description: 'Cédula o correo duplicado' })
  create(@Body() dto: CreateTecnicoDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTecnicoDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleNombre.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Desactivar técnico (sin solicitudes abiertas)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
