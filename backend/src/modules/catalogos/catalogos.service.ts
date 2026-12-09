import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';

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

@Injectable()
export class CatalogosService {
  constructor(private prisma: PrismaService) {}

  // ==================== HELPERS ====================

  private mapEspecialidad(e: any): EspecialidadResponseDto {
    return {
      id: e.id,
      nombre: e.nombre,
      descripcion: e.descripcion,
      activo: e.activo,
    };
  }

  private mapCategoria(c: any): CategoriaResponseDto {
    return {
      id: c.id,
      nombre: c.nombre,
      descripcion: c.descripcion,
      especialidadId: c.especialidad_id,
      especialidadNombre: c.especialidades?.nombre,
      activo: c.activo,
      creadoEn: c.creado_en ?? new Date(),
    };
  }

  private mapPrioridad(p: any): PrioridadResponseDto {
    return {
      id: p.id,
      nombre: p.nombre,
      plazoHoras: p.plazo_horas,
      orden: p.orden,
      activo: p.activo,
    };
  }

  private mapEstado(e: any): EstadoResponseDto {
    return {
      id: e.id,
      nombre: e.nombre,
      descripcion: e.descripcion,
      esFinal: e.es_final,
      activo: e.activo,
    };
  }

  private mapParametro(p: any): ParametroResponseDto {
    return {
      id: p.id,
      clave: p.clave,
      valor: p.valor,
      descripcion: p.descripcion,
    };
  }

  private mapSede(s: any): SedeResponseDto {
    return {
      id: s.id,
      clienteId: s.cliente_id,
      clienteRazonSocial: s.clientes?.razon_social,
      nombre: s.nombre,
      direccion: s.direccion,
      ciudad: s.ciudad,
      activo: s.activo,
      creadoEn: s.creado_en,
    };
  }

  private async paginate<T>(
    findMany: (args: { skip: number; take: number }) => Promise<T[]>,
    count: () => Promise<number>,
    page: number,
    limit: number,
  ): Promise<PaginatedResponseDto<T>> {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      findMany({ skip, take: limit }),
      count(),
    ]);
    return new PaginatedResponseDto(data, total, page, limit);
  }

  // ==================== ESPECIALIDADES ====================

  async createEspecialidad(dto: CreateEspecialidadDto): Promise<EspecialidadResponseDto> {
    const existing = await this.prisma.especialidades.findUnique({ where: { nombre: dto.nombre } });
    if (existing) throw new ConflictException('La especialidad ya existe');

    const especialidad = await this.prisma.especialidades.create({ data: dto });
    return this.mapEspecialidad(especialidad);
  }

  async findAllEspecialidades(
    pagination: PaginationDto,
    filters?: { activo?: boolean; search?: string },
  ): Promise<PaginatedResponseDto<EspecialidadResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.activo !== undefined) where.activo = filters.activo;
    if (filters?.search) {
      where.OR = [
        { nombre: { contains: filters.search, mode: 'insensitive' } },
        { descripcion: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.paginate(
      (opts) => this.prisma.especialidades.findMany({ ...opts, where, orderBy: { nombre: 'asc' } }),
      () => this.prisma.especialidades.count({ where }),
      page,
      limit,
    ).then((res) => ({
      ...res,
      data: res.data.map(this.mapEspecialidad),
    }));
  }

  async findOneEspecialidad(id: number): Promise<EspecialidadResponseDto> {
    const especialidad = await this.prisma.especialidades.findUnique({ where: { id } });
    if (!especialidad) throw new NotFoundException('Especialidad no encontrada');
    return this.mapEspecialidad(especialidad);
  }

  async updateEspecialidad(id: number, dto: UpdateEspecialidadDto): Promise<EspecialidadResponseDto> {
    await this.findOneEspecialidad(id);
    if (dto.nombre) {
      const existing = await this.prisma.especialidades.findUnique({ where: { nombre: dto.nombre } });
      if (existing && existing.id !== id) throw new ConflictException('La especialidad ya existe');
    }
    const updated = await this.prisma.especialidades.update({ where: { id }, data: dto });
    return this.mapEspecialidad(updated);
  }

  async deleteEspecialidad(id: number): Promise<{ message: string }> {
    await this.findOneEspecialidad(id);
    const categorias = await this.prisma.categorias_servicio.count({ where: { especialidad_id: id } });
    if (categorias > 0) throw new BadRequestException('No se puede eliminar: tiene categorías asociadas');
    await this.prisma.especialidades.delete({ where: { id } });
    return { message: 'Especialidad eliminada' };
  }

  // ==================== CATEGORÍAS ====================

  async createCategoria(dto: CreateCategoriaDto): Promise<CategoriaResponseDto> {
    const especialidad = await this.prisma.especialidades.findUnique({ where: { id: dto.especialidadId } });
    if (!especialidad) throw new NotFoundException('Especialidad no encontrada');

    const existing = await this.prisma.categorias_servicio.findUnique({ where: { nombre: dto.nombre } });
    if (existing) throw new ConflictException('La categoría ya existe');

    const categoria = await this.prisma.categorias_servicio.create({
      data: {
        nombre: dto.nombre,
        descripcion: dto.descripcion,
        especialidad_id: dto.especialidadId,
        activo: dto.activo ?? true,
      },
    });
    return this.mapCategoria({ ...categoria, especialidades: especialidad });
  }

  async findAllCategorias(
    pagination: PaginationDto,
    filters?: { activo?: boolean; especialidadId?: number; search?: string },
  ): Promise<PaginatedResponseDto<CategoriaResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.activo !== undefined) where.activo = filters.activo;
    if (filters?.especialidadId) where.especialidad_id = filters.especialidadId;
    if (filters?.search) {
      where.OR = [
        { nombre: { contains: filters.search, mode: 'insensitive' } },
        { descripcion: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.paginate(
      (opts) =>
        this.prisma.categorias_servicio.findMany({
          ...opts,
          where,
          include: { especialidades: true },
          orderBy: { nombre: 'asc' },
        }),
      () => this.prisma.categorias_servicio.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapCategoria) }));
  }

  async findOneCategoria(id: number): Promise<CategoriaResponseDto> {
    const categoria = await this.prisma.categorias_servicio.findUnique({
      where: { id },
      include: { especialidades: true },
    });
    if (!categoria) throw new NotFoundException('Categoría no encontrada');
    return this.mapCategoria(categoria);
  }

  async updateCategoria(id: number, dto: UpdateCategoriaDto): Promise<CategoriaResponseDto> {
    await this.findOneCategoria(id);
    if (dto.especialidadId) {
      const especialidad = await this.prisma.especialidades.findUnique({ where: { id: dto.especialidadId } });
      if (!especialidad) throw new NotFoundException('Especialidad no encontrada');
    }
    if (dto.nombre) {
      const existing = await this.prisma.categorias_servicio.findUnique({ where: { nombre: dto.nombre } });
      if (existing && existing.id !== id) throw new ConflictException('La categoría ya existe');
    }
    const data: any = { ...dto };
    if (dto.especialidadId) data.especialidad_id = dto.especialidadId;
    delete data.especialidadId;
    const updated = await this.prisma.categorias_servicio.update({
      where: { id },
      data,
      include: { especialidades: true },
    });
    return this.mapCategoria(updated);
  }

  async deleteCategoria(id: number): Promise<{ message: string }> {
    await this.findOneCategoria(id);
    const solicitudes = await this.prisma.solicitudes.count({ where: { categoria_id: id } });
    if (solicitudes > 0) throw new BadRequestException('No se puede eliminar: tiene solicitudes asociadas');
    await this.prisma.categorias_servicio.delete({ where: { id } });
    return { message: 'Categoría eliminada' };
  }

  // ==================== PRIORIDADES ====================

  async createPrioridad(dto: CreatePrioridadDto): Promise<PrioridadResponseDto> {
    const existingNombre = await this.prisma.prioridades.findUnique({ where: { nombre: dto.nombre } });
    if (existingNombre) throw new ConflictException('La prioridad ya existe');

    const existingOrden = await this.prisma.prioridades.findUnique({ where: { orden: dto.orden } });
    if (existingOrden) throw new ConflictException('El orden ya está en uso');

    const prioridad = await this.prisma.prioridades.create({
      data: {
        nombre: dto.nombre,
        plazo_horas: dto.plazoHoras,
        orden: dto.orden,
      },
    });
    return this.mapPrioridad(prioridad);
  }

  async findAllPrioridades(
    pagination: PaginationDto,
    filters?: { activo?: boolean },
  ): Promise<PaginatedResponseDto<PrioridadResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};
    if (filters?.activo !== undefined) where.activo = filters.activo;

    return this.paginate(
      (opts) => this.prisma.prioridades.findMany({ ...opts, where, orderBy: { orden: 'asc' } }),
      () => this.prisma.prioridades.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapPrioridad) }));
  }

  async findOnePrioridad(id: number): Promise<PrioridadResponseDto> {
    const prioridad = await this.prisma.prioridades.findUnique({ where: { id } });
    if (!prioridad) throw new NotFoundException('Prioridad no encontrada');
    return this.mapPrioridad(prioridad);
  }

  async updatePrioridad(id: number, dto: UpdatePrioridadDto): Promise<PrioridadResponseDto> {
    await this.findOnePrioridad(id);
    if (dto.nombre) {
      const existing = await this.prisma.prioridades.findUnique({ where: { nombre: dto.nombre } });
      if (existing && existing.id !== id) throw new ConflictException('La prioridad ya existe');
    }
    if (dto.orden) {
      const existing = await this.prisma.prioridades.findUnique({ where: { orden: dto.orden } });
      if (existing && existing.id !== id) throw new ConflictException('El orden ya está en uso');
    }
    const data: any = { ...dto };
    if (dto.plazoHoras) data.plazo_horas = dto.plazoHoras;
    delete data.plazoHoras;
    delete data.activo; // not in schema
    const updated = await this.prisma.prioridades.update({ where: { id }, data });
    return this.mapPrioridad(updated);
  }

  async deletePrioridad(id: number): Promise<{ message: string }> {
    await this.findOnePrioridad(id);
    const solicitudes = await this.prisma.solicitudes.count({ where: { prioridad_id: id } });
    if (solicitudes > 0) throw new BadRequestException('No se puede eliminar: tiene solicitudes asociadas');
    await this.prisma.prioridades.delete({ where: { id } });
    return { message: 'Prioridad eliminada' };
  }

  // ==================== ESTADOS ====================

  async createEstado(dto: CreateEstadoDto): Promise<EstadoResponseDto> {
    const existing = await this.prisma.estados.findUnique({ where: { nombre: dto.nombre } });
    if (existing) throw new ConflictException('El estado ya existe');

    const estado = await this.prisma.estados.create({
      data: {
        nombre: dto.nombre,
        descripcion: dto.descripcion,
        es_final: dto.esFinal ?? false,
      },
    });
    return this.mapEstado(estado);
  }

  async findAllEstados(
    pagination: PaginationDto,
    filters?: { },
  ): Promise<PaginatedResponseDto<EstadoResponseDto>> {
    const { page, limit } = pagination;

    return this.paginate(
      (opts) => this.prisma.estados.findMany({ ...opts, orderBy: { id: 'asc' } }),
      () => this.prisma.estados.count({}),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapEstado) }));
  }

  async findOneEstado(id: number): Promise<EstadoResponseDto> {
    const estado = await this.prisma.estados.findUnique({ where: { id } });
    if (!estado) throw new NotFoundException('Estado no encontrado');
    return this.mapEstado(estado);
  }

  async updateEstado(id: number, dto: UpdateEstadoDto): Promise<EstadoResponseDto> {
    await this.findOneEstado(id);
    if (dto.nombre) {
      const existing = await this.prisma.estados.findUnique({ where: { nombre: dto.nombre } });
      if (existing && existing.id !== id) throw new ConflictException('El estado ya existe');
    }
    const data: any = { ...dto };
    if (dto.esFinal !== undefined) data.es_final = dto.esFinal;
    delete data.esFinal;
    const updated = await this.prisma.estados.update({ where: { id }, data });
    return this.mapEstado(updated);
  }

  async deleteEstado(id: number): Promise<{ message: string }> {
    await this.findOneEstado(id);
    const solicitudes = await this.prisma.solicitudes.count({ where: { estado_id: id } });
    if (solicitudes > 0) throw new BadRequestException('No se puede eliminar: tiene solicitudes asociadas');
    await this.prisma.estados.delete({ where: { id } });
    return { message: 'Estado eliminado' };
  }

  // ==================== PARÁMETROS ====================

  async createParametro(dto: CreateParametroDto): Promise<ParametroResponseDto> {
    const existing = await this.prisma.parametros_operativos.findUnique({ where: { clave: dto.clave } });
    if (existing) throw new ConflictException('El parámetro ya existe');

    const parametro = await this.prisma.parametros_operativos.create({ data: dto });
    return this.mapParametro(parametro);
  }

  async findAllParametros(
    pagination: PaginationDto,
    filters?: { search?: string },
  ): Promise<PaginatedResponseDto<ParametroResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};
    if (filters?.search) {
      where.OR = [
        { clave: { contains: filters.search, mode: 'insensitive' } },
        { valor: { contains: filters.search, mode: 'insensitive' } },
        { descripcion: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.paginate(
      (opts) => this.prisma.parametros_operativos.findMany({ ...opts, where, orderBy: { clave: 'asc' } }),
      () => this.prisma.parametros_operativos.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapParametro) }));
  }

  async findOneParametro(id: number): Promise<ParametroResponseDto> {
    const parametro = await this.prisma.parametros_operativos.findUnique({ where: { id } });
    if (!parametro) throw new NotFoundException('Parámetro no encontrado');
    return this.mapParametro(parametro);
  }

  async findParametroByClave(clave: string): Promise<ParametroResponseDto | null> {
    const parametro = await this.prisma.parametros_operativos.findUnique({ where: { clave } });
    return parametro ? this.mapParametro(parametro) : null;
  }

  async updateParametro(id: number, dto: UpdateParametroDto): Promise<ParametroResponseDto> {
    await this.findOneParametro(id);
    if (dto.clave) {
      const existing = await this.prisma.parametros_operativos.findUnique({ where: { clave: dto.clave } });
      if (existing && existing.id !== id) throw new ConflictException('La clave ya existe');
    }
    const updated = await this.prisma.parametros_operativos.update({ where: { id }, data: dto });
    return this.mapParametro(updated);
  }

  async deleteParametro(id: number): Promise<{ message: string }> {
    await this.findOneParametro(id);
    await this.prisma.parametros_operativos.delete({ where: { id } });
    return { message: 'Parámetro eliminado' };
  }

  // ==================== SEDES ====================

  async createSede(dto: CreateSedeDto): Promise<SedeResponseDto> {
    const cliente = await this.prisma.clientes.findUnique({ where: { id: dto.clienteId } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');

    const existing = await this.prisma.sedes.findFirst({
      where: { cliente_id: dto.clienteId, nombre: dto.nombre },
    });
    if (existing) throw new ConflictException('La sede ya existe para este cliente');

    const sede = await this.prisma.sedes.create({
      data: {
        cliente_id: dto.clienteId,
        nombre: dto.nombre,
        direccion: dto.direccion,
        ciudad: dto.ciudad ?? 'Guayaquil',
        activo: dto.activo ?? true,
      },
      include: { clientes: true },
    });
    return this.mapSede(sede);
  }

  async findAllSedes(
    pagination: PaginationDto,
    filters?: { clienteId?: number; activo?: boolean; search?: string },
  ): Promise<PaginatedResponseDto<SedeResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.clienteId) where.cliente_id = filters.clienteId;
    if (filters?.activo !== undefined) where.activo = filters.activo;
    if (filters?.search) {
      where.OR = [
        { nombre: { contains: filters.search, mode: 'insensitive' } },
        { direccion: { contains: filters.search, mode: 'insensitive' } },
        { ciudad: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.paginate(
      (opts) =>
        this.prisma.sedes.findMany({
          ...opts,
          where,
          include: { clientes: true },
          orderBy: { nombre: 'asc' },
        }),
      () => this.prisma.sedes.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapSede) }));
  }

  async findOneSede(id: number): Promise<SedeResponseDto> {
    const sede = await this.prisma.sedes.findUnique({
      where: { id },
      include: { clientes: true },
    });
    if (!sede) throw new NotFoundException('Sede no encontrada');
    return this.mapSede(sede);
  }

  async updateSede(id: number, dto: UpdateSedeDto): Promise<SedeResponseDto> {
    await this.findOneSede(id);
    if (dto.clienteId) {
      const cliente = await this.prisma.clientes.findUnique({ where: { id: dto.clienteId } });
      if (!cliente) throw new NotFoundException('Cliente no encontrado');
    }
    if (dto.nombre || dto.clienteId) {
      const clienteId = dto.clienteId ?? (await this.findOneSede(id)).clienteId;
      const existing = await this.prisma.sedes.findFirst({
        where: { cliente_id: clienteId, nombre: dto.nombre, NOT: { id } },
      });
      if (existing) throw new ConflictException('La sede ya existe para este cliente');
    }
    const data: any = { ...dto };
    if (dto.clienteId) data.cliente_id = dto.clienteId;
    delete data.clienteId;
    const updated = await this.prisma.sedes.update({
      where: { id },
      data,
      include: { clientes: true },
    });
    return this.mapSede(updated);
  }

  async deleteSede(id: number): Promise<{ message: string }> {
    await this.findOneSede(id);
    const solicitudes = await this.prisma.solicitudes.count({ where: { sede_id: id } });
    if (solicitudes > 0) throw new BadRequestException('No se puede eliminar: tiene solicitudes asociadas');
    await this.prisma.sedes.delete({ where: { id } });
    return { message: 'Sede eliminada' };
  }
}