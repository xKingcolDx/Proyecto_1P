import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { UsuarioResponseDto } from './dto/usuario-response.dto';
import { RoleNombre } from './enums/role-nombre.enum';

@Injectable()
export class UsuariosService {
  constructor(private prisma: PrismaService) {}

  private mapUsuario(u: any): UsuarioResponseDto {
    return {
      id: u.id,
      nombre: u.nombre,
      apellido: u.apellido,
      email: u.email,
      rol: u.roles?.nombre as RoleNombre,
      activo: u.activo,
      clienteId: u.clientes?.id,
      clienteRazonSocial: u.clientes?.razon_social,
      tecnicoId: u.tecnicos?.id,
      tecnicoCedula: u.tecnicos?.cedula,
      especialidadIds: u.tecnicos?.tecnico_especialidades?.map((te: any) => te.especialidad_id) || [],
      creadoEn: u.creado_en,
      actualizadoEn: u.actualizado_en,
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

  async create(dto: CreateUsuarioDto): Promise<UsuarioResponseDto> {
    const existing = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('El email ya está registrado');

    const rol = await this.prisma.roles.findUnique({ where: { nombre: dto.rol } });
    if (!rol) throw new BadRequestException('Rol inválido');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Validaciones específicas por rol
    if (dto.rol === RoleNombre.CLIENTE) {
      if (!dto.razonSocial || !dto.ruc) throw new BadRequestException('Clientes requieren razonSocial y ruc');
      const existingRuc = await this.prisma.clientes.findUnique({ where: { ruc: dto.ruc } });
      if (existingRuc) throw new ConflictException('El RUC ya está registrado');
    }

    if (dto.rol === RoleNombre.TECNICO) {
      if (!dto.cedula) throw new BadRequestException('Técnicos requieren cédula');
      const existingCedula = await this.prisma.tecnicos.findUnique({ where: { cedula: dto.cedula } });
      if (existingCedula) throw new ConflictException('La cédula ya está registrada');
    }

    const usuario = await this.prisma.$transaction(async (tx) => {
      const user = await tx.usuarios.create({
        data: {
          nombre: dto.nombre,
          apellido: dto.apellido,
          email: dto.email,
          password_hash: passwordHash,
          rol_id: rol.id,
          activo: true,
        },
      });

      if (dto.rol === RoleNombre.CLIENTE) {
        await tx.clientes.create({
          data: {
            usuario_id: user.id,
            razon_social: dto.razonSocial!,
            ruc: dto.ruc!,
            telefono: dto.telefono,
            direccion: dto.direccion,
            activo: true,
          },
        });
      }

      if (dto.rol === RoleNombre.TECNICO) {
        const tecnico = await tx.tecnicos.create({
          data: {
            usuario_id: user.id,
            cedula: dto.cedula!,
            telefono: dto.telefonoTecnico,
            carga_maxima: dto.cargaMaxima ?? 5,
            disponible: true,
            activo: true,
          },
        });

        if (dto.especialidadIds?.length) {
          await tx.tecnico_especialidades.createMany({
            data: dto.especialidadIds.map((espId) => ({
              tecnico_id: tecnico.id,
              especialidad_id: espId,
            })),
          });
        }
      }

      return user;
    });

    const fullUser = await this.prisma.usuarios.findUnique({
      where: { id: usuario.id },
      include: { roles: true, clientes: true, tecnicos: { include: { tecnico_especialidades: true } } },
    });

    return this.mapUsuario(fullUser!);
  }

  async findAll(
    pagination: PaginationDto,
    filters?: { rol?: RoleNombre; activo?: boolean; search?: string },
  ): Promise<PaginatedResponseDto<UsuarioResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.rol) where.roles = { nombre: filters.rol };
    if (filters?.activo !== undefined) where.activo = filters.activo;
    if (filters?.search) {
      where.OR = [
        { nombre: { contains: filters.search, mode: 'insensitive' } },
        { apellido: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.paginate(
      (opts) =>
        this.prisma.usuarios.findMany({
          ...opts,
          where,
          include: { roles: true, clientes: true, tecnicos: { include: { tecnico_especialidades: true } } },
          orderBy: { creado_en: 'desc' },
        }),
      () => this.prisma.usuarios.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapUsuario) }));
  }

  async findOne(id: number): Promise<UsuarioResponseDto> {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { id },
      include: { roles: true, clientes: true, tecnicos: { include: { tecnico_especialidades: true } } },
    });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    return this.mapUsuario(usuario);
  }

  async update(id: number, dto: UpdateUsuarioDto): Promise<UsuarioResponseDto> {
    await this.findOne(id);

    if (dto.email) {
      const existing = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });
      if (existing && existing.id !== id) throw new ConflictException('El email ya está registrado');
    }

    if (dto.rol) {
      const rol = await this.prisma.roles.findUnique({ where: { nombre: dto.rol } });
      if (!rol) throw new BadRequestException('Rol inválido');
    }

    if (dto.password) {
      dto.password = await bcrypt.hash(dto.password, 12);
    }

    const data: any = { ...dto };
    if (dto.rol) {
      const rol = await this.prisma.roles.findUnique({ where: { nombre: dto.rol } });
      data.rol_id = rol!.id;
    }
    delete data.rol;

    await this.prisma.$transaction(async (tx) => {
      await tx.usuarios.update({ where: { id }, data });

      // Manejar datos específicos de CLIENTE
      if (dto.rol === RoleNombre.CLIENTE || (await tx.usuarios.findUnique({ where: { id }, select: { roles: { select: { nombre: true } } } }))?.roles?.nombre === RoleNombre.CLIENTE) {
        const clienteData: any = {};
        if (dto.razonSocial) clienteData.razon_social = dto.razonSocial;
        if (dto.ruc) clienteData.ruc = dto.ruc;
        if (dto.telefono) clienteData.telefono = dto.telefono;
        if (dto.direccion) clienteData.direccion = dto.direccion;

        if (Object.keys(clienteData).length > 0) {
          const cliente = await tx.clientes.findUnique({ where: { usuario_id: id } });
          if (cliente) {
            await tx.clientes.update({ where: { id: cliente.id }, data: clienteData });
          } else if (dto.razonSocial && dto.ruc) {
            await tx.clientes.create({ data: { usuario_id: id, ...clienteData, activo: true } });
          }
        }
      }

      // Manejar datos específicos de TÉCNICO
      if (dto.rol === RoleNombre.TECNICO || (await tx.usuarios.findUnique({ where: { id }, select: { roles: { select: { nombre: true } } } }))?.roles?.nombre === RoleNombre.TECNICO) {
        const tecnicoData: any = {};
        if (dto.cedula) tecnicoData.cedula = dto.cedula;
        if (dto.telefonoTecnico) tecnicoData.telefono = dto.telefonoTecnico;
        if (dto.cargaMaxima) tecnicoData.carga_maxima = dto.cargaMaxima;

        if (Object.keys(tecnicoData).length > 0) {
          const tecnico = await tx.tecnicos.findUnique({ where: { usuario_id: id } });
          if (tecnico) {
            await tx.tecnicos.update({ where: { id: tecnico.id }, data: tecnicoData });
          } else if (dto.cedula) {
            await tx.tecnicos.create({ data: { usuario_id: id, ...tecnicoData, disponible: true, activo: true } });
          }
        }

        if (dto.especialidadIds) {
          const tecnico = await tx.tecnicos.findUnique({ where: { usuario_id: id } });
          if (tecnico) {
            await tx.tecnico_especialidades.deleteMany({ where: { tecnico_id: tecnico.id } });
            await tx.tecnico_especialidades.createMany({
              data: dto.especialidadIds.map((espId) => ({
                tecnico_id: tecnico.id,
                especialidad_id: espId,
              })),
            });
          }
        }
      }
    });

    const updated = await this.prisma.usuarios.findUnique({
      where: { id },
      include: { roles: true, clientes: true, tecnicos: { include: { tecnico_especialidades: true } } },
    });

    return this.mapUsuario(updated!);
  }

  async delete(id: number): Promise<{ message: string }> {
    await this.findOne(id);
    // Baja lógica: el usuario tiene historial y solicitudes relacionadas.
    await this.prisma.usuarios.update({ where: { id }, data: { activo: false, actualizado_en: new Date() } });
    return { message: 'Usuario desactivado' };
  }

  async getTecnicosDisponibles(especialidadId?: number): Promise<UsuarioResponseDto[]> {
    const where: any = {
      roles: { nombre: RoleNombre.TECNICO },
      activo: true,
      tecnicos: { disponible: true, activo: true },
    };

    if (especialidadId) {
      where.tecnicos = {
        ...where.tecnicos,
        tecnico_especialidades: { some: { especialidad_id: especialidadId } },
      };
    }

    const tecnicos = await this.prisma.usuarios.findMany({
      where,
      include: { roles: true, clientes: true, tecnicos: { include: { tecnico_especialidades: true } } },
      orderBy: { nombre: 'asc' },
    });

    return tecnicos.map(this.mapUsuario);
  }

  async getClientes(): Promise<UsuarioResponseDto[]> {
    const clientes = await this.prisma.usuarios.findMany({
      where: { roles: { nombre: RoleNombre.CLIENTE }, activo: true },
      include: { roles: true, clientes: true, tecnicos: true },
      orderBy: { nombre: 'asc' },
    });
    return clientes.map(this.mapUsuario);
  }
}