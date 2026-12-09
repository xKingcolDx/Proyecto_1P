import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { cedulaValida } from '../../common/utils/ecuador';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { ESTADOS_ABIERTOS } from '../solicitudes/reglas-negocio';
import { CreateTecnicoDto, UpdateTecnicoDto } from './dto/tecnico.dto';

const INCLUDE = {
  usuarios: true,
  tecnico_especialidades: { include: { especialidades: true } },
  _count: {
    select: {
      asignaciones: { where: { activa: true, solicitudes: { estados: { nombre: { in: ESTADOS_ABIERTOS } } } } },
    },
  },
};

@Injectable()
export class TecnicosService {
  constructor(private prisma: PrismaService) {}

  private map = (t: any) => {
    const esp = t.tecnico_especialidades ?? [];
    return {
      id: t.id,
      usuarioId: t.usuario_id,
      cedula: t.cedula,
      nombre: t.usuarios?.nombre,
      apellido: t.usuarios?.apellido,
      nombreCompleto: t.usuarios ? `${t.usuarios.nombre} ${t.usuarios.apellido}` : undefined,
      email: t.usuarios?.email,
      telefono: t.telefono,
      especialidadIds: esp.map((e: any) => e.especialidad_id),
      especialidades: esp.map((e: any) => ({ id: e.especialidad_id, nombre: e.especialidades?.nombre })),
      cargaMaxima: t.carga_maxima,
      cargaActual: t._count?.asignaciones ?? 0,
      disponible: t.disponible,
      activo: t.activo,
    };
  };

  private async validarEspecialidades(ids: number[]) {
    const n = await this.prisma.especialidades.count({ where: { id: { in: ids }, activo: true } });
    if (n !== new Set(ids).size) throw new UnprocessableEntityException('Alguna especialidad no existe o está inactiva');
  }

  async findAll(page: number, limit: number, search?: string) {
    const s = search?.trim();
    const where = s
      ? {
          OR: [
            { cedula: { contains: s } },
            { usuarios: { nombre: { contains: s, mode: 'insensitive' as const } } },
            { usuarios: { apellido: { contains: s, mode: 'insensitive' as const } } },
            { usuarios: { email: { contains: s, mode: 'insensitive' as const } } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.tecnicos.findMany({ where, include: INCLUDE, orderBy: { id: 'asc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.tecnicos.count({ where }),
    ]);
    return new PaginatedResponseDto(rows.map(this.map), total, page, limit);
  }

  async findOne(id: number) {
    const t = await this.prisma.tecnicos.findUnique({ where: { id }, include: INCLUDE });
    if (!t) throw new NotFoundException('Técnico no encontrado');
    return this.map(t);
  }

  async create(dto: CreateTecnicoDto) {
    if (!cedulaValida(dto.cedula)) throw new UnprocessableEntityException('Cédula ecuatoriana inválida');
    if (await this.prisma.tecnicos.findUnique({ where: { cedula: dto.cedula } })) {
      throw new ConflictException('Ya existe un técnico con esa cédula');
    }
    if (await this.prisma.usuarios.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException('El correo ya está registrado');
    }
    await this.validarEspecialidades(dto.especialidadIds);
    const rol = await this.prisma.roles.findUniqueOrThrow({ where: { nombre: RoleNombre.TECNICO } });
    const hash = await bcrypt.hash(dto.password, 12);

    const tecnico = await this.prisma.$transaction(async (tx) => {
      const u = await tx.usuarios.create({
        data: { rol_id: rol.id, nombre: dto.nombre, apellido: dto.apellido, email: dto.email, password_hash: hash, activo: dto.activo ?? true },
      });
      const t = await tx.tecnicos.create({
        data: {
          usuario_id: u.id,
          cedula: dto.cedula,
          telefono: dto.telefono,
          carga_maxima: dto.cargaMaxima ?? 5,
          disponible: dto.disponible ?? true,
          activo: dto.activo ?? true,
        },
      });
      await tx.tecnico_especialidades.createMany({
        data: [...new Set(dto.especialidadIds)].map((especialidad_id) => ({ tecnico_id: t.id, especialidad_id })),
      });
      return t;
    });
    return this.findOne(tecnico.id);
  }

  async update(id: number, dto: UpdateTecnicoDto) {
    const actual = await this.prisma.tecnicos.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Técnico no encontrado');
    if (dto.email) {
      const otro = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });
      if (otro && otro.id !== actual.usuario_id) throw new ConflictException('El correo ya está registrado');
    }
    if (dto.especialidadIds) await this.validarEspecialidades(dto.especialidadIds);

    await this.prisma.$transaction(async (tx) => {
      await tx.tecnicos.update({
        where: { id },
        data: { telefono: dto.telefono, carga_maxima: dto.cargaMaxima, disponible: dto.disponible, activo: dto.activo },
      });
      await tx.usuarios.update({
        where: { id: actual.usuario_id },
        data: { nombre: dto.nombre, apellido: dto.apellido, email: dto.email, activo: dto.activo, actualizado_en: new Date() },
      });
      if (dto.especialidadIds) {
        await tx.tecnico_especialidades.deleteMany({ where: { tecnico_id: id } });
        await tx.tecnico_especialidades.createMany({
          data: [...new Set(dto.especialidadIds)].map((especialidad_id) => ({ tecnico_id: id, especialidad_id })),
        });
      }
    });
    return this.findOne(id);
  }

  /** Baja lógica: no puede tener solicitudes abiertas asignadas. */
  async remove(id: number) {
    const t = await this.findOne(id);
    if (t.cargaActual > 0) {
      throw new ConflictException(`El técnico tiene ${t.cargaActual} solicitud(es) abiertas: reasígnelas primero`);
    }
    await this.prisma.$transaction([
      this.prisma.tecnicos.update({ where: { id }, data: { activo: false, disponible: false } }),
      this.prisma.usuarios.update({ where: { id: t.usuarioId }, data: { activo: false } }),
    ]);
    return { message: 'Técnico desactivado' };
  }
}
