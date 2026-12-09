import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { rucValido } from '../../common/utils/ecuador';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { CreateClienteDto, UpdateClienteDto } from './dto/cliente.dto';

const INCLUDE = { usuarios: true, sedes: { where: { activo: true }, orderBy: { id: 'asc' as const } } };

@Injectable()
export class ClientesService {
  constructor(private prisma: PrismaService) {}

  private map = (c: any) => ({
    id: c.id,
    usuarioId: c.usuario_id,
    ruc: c.ruc,
    razonSocial: c.razon_social,
    nombre: c.usuarios?.nombre,
    apellido: c.usuarios?.apellido,
    contacto: c.usuarios ? `${c.usuarios.nombre} ${c.usuarios.apellido}` : undefined,
    email: c.usuarios?.email,
    telefono: c.telefono,
    direccion: c.direccion,
    activo: c.activo,
    creadoEn: c.creado_en,
    sedes: (c.sedes ?? []).map((s: any) => ({ id: s.id, nombre: s.nombre, direccion: s.direccion, ciudad: s.ciudad })),
  });

  async findAll(page: number, limit: number, search?: string) {
    const where = search?.trim()
      ? {
          OR: [
            { razon_social: { contains: search.trim(), mode: 'insensitive' as const } },
            { ruc: { contains: search.trim() } },
            { usuarios: { email: { contains: search.trim(), mode: 'insensitive' as const } } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.clientes.findMany({ where, include: INCLUDE, orderBy: { razon_social: 'asc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.clientes.count({ where }),
    ]);
    return new PaginatedResponseDto(rows.map(this.map), total, page, limit);
  }

  async findOne(id: number) {
    const c = await this.prisma.clientes.findUnique({ where: { id }, include: INCLUDE });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    return this.map(c);
  }

  /** Crea el usuario de acceso (rol cliente), el cliente y su sede matriz. */
  async create(dto: CreateClienteDto, opciones: { emailVerificado?: boolean } = {}) {
    if (!rucValido(dto.ruc)) throw new UnprocessableEntityException('RUC inválido');
    if (await this.prisma.clientes.findUnique({ where: { ruc: dto.ruc } })) {
      throw new ConflictException('Ya existe un cliente con ese RUC');
    }
    if (await this.prisma.usuarios.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException('El correo ya está registrado');
    }
    const rol = await this.prisma.roles.findUniqueOrThrow({ where: { nombre: RoleNombre.CLIENTE } });
    const hash = await bcrypt.hash(dto.password, 12);

    const cliente = await this.prisma.$transaction(async (tx) => {
      const u = await tx.usuarios.create({
        data: { rol_id: rol.id, nombre: dto.nombre, apellido: dto.apellido, email: dto.email, password_hash: hash, activo: dto.activo ?? true, email_verificado: opciones.emailVerificado ?? true },
      });
      const c = await tx.clientes.create({
        data: {
          usuario_id: u.id,
          ruc: dto.ruc,
          razon_social: dto.razonSocial,
          telefono: dto.telefono,
          direccion: dto.direccion,
          activo: dto.activo ?? true,
        },
      });
      await tx.sedes.create({
        data: { cliente_id: c.id, nombre: 'Matriz', direccion: dto.direccion || 'Sin dirección registrada' },
      });
      return c;
    });
    return this.findOne(cliente.id);
  }

  async update(id: number, dto: UpdateClienteDto) {
    const actual = await this.prisma.clientes.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Cliente no encontrado');
    if (dto.email) {
      const otro = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });
      if (otro && otro.id !== actual.usuario_id) throw new ConflictException('El correo ya está registrado');
    }
    await this.prisma.$transaction([
      this.prisma.clientes.update({
        where: { id },
        data: { razon_social: dto.razonSocial, telefono: dto.telefono, direccion: dto.direccion, activo: dto.activo },
      }),
      this.prisma.usuarios.update({
        where: { id: actual.usuario_id },
        data: { nombre: dto.nombre, apellido: dto.apellido, email: dto.email, activo: dto.activo, actualizado_en: new Date() },
      }),
    ]);
    return this.findOne(id);
  }

  /** Baja lógica: el cliente conserva sus solicitudes e historial. */
  async remove(id: number) {
    const c = await this.prisma.clientes.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    await this.prisma.$transaction([
      this.prisma.clientes.update({ where: { id }, data: { activo: false } }),
      this.prisma.usuarios.update({ where: { id: c.usuario_id }, data: { activo: false } }),
    ]);
    return { message: 'Cliente desactivado' };
  }
}
