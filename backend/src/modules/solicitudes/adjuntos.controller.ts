import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { extname, join, resolve } from 'path';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { PrismaService } from '../prisma/prisma.service';
import { SolicitudesService } from './solicitudes.service';

export const DIR_ADJUNTOS = resolve(process.env.UPLOADS_DIR ?? 'uploads');
const TIPOS = ['image/png', 'image/jpeg', 'application/pdf'];
const MAX_BYTES = 5 * 1024 * 1024;

interface ArchivoSubido {
  originalname: string;
  filename: string;
  mimetype: string;
  size: number;
}

@ApiTags('Solicitudes')
@Controller('solicitudes/:id/adjuntos')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AdjuntosController {
  constructor(
    private prisma: PrismaService,
    private solicitudes: SolicitudesService,
  ) {
    if (!existsSync(DIR_ADJUNTOS)) mkdirSync(DIR_ADJUNTOS, { recursive: true });
  }

  @Post()
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Subir hasta 3 adjuntos (PNG, JPG o PDF de máx. 5 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { adjuntos: { type: 'array', items: { type: 'string', format: 'binary' } } } } })
  @UseInterceptors(
    FilesInterceptor('adjuntos', 3, {
      storage: diskStorage({
        destination: DIR_ADJUNTOS,
        filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
      }),
      limits: { fileSize: MAX_BYTES },
      fileFilter: (_req, file, cb) =>
        TIPOS.includes(file.mimetype)
          ? cb(null, true)
          : cb(new BadRequestException(`Tipo no permitido: ${file.originalname} (solo PNG, JPG o PDF)`), false),
    }),
  )
  async subir(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() archivos: ArchivoSubido[],
    @CurrentUser() user: JwtPayload,
  ) {
    await this.solicitudes.findOne(id, user); // valida existencia y acceso
    if (!archivos?.length) throw new BadRequestException('No se recibió ningún archivo');
    await this.prisma.adjuntos.createMany({
      data: archivos.map((a) => ({
        solicitud_id: id,
        nombre_archivo: a.originalname.slice(0, 200),
        ruta_archivo: a.filename,
        tipo_mime: a.mimetype,
        tamano_bytes: a.size,
        subido_por: user.sub,
      })),
    });
    return (await this.solicitudes.findOne(id, user)).adjuntos;
  }

  @Get(':adjuntoId')
  @Roles(RoleNombre.ADMIN, RoleNombre.COORDINADOR, RoleNombre.TECNICO, RoleNombre.CLIENTE)
  @ApiOperation({ summary: 'Descargar un adjunto' })
  async descargar(
    @Param('id', ParseIntPipe) id: number,
    @Param('adjuntoId', ParseIntPipe) adjuntoId: number,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    await this.solicitudes.findOne(id, user);
    const adj = await this.prisma.adjuntos.findFirst({ where: { id: adjuntoId, solicitud_id: id } });
    const ruta = adj && join(DIR_ADJUNTOS, adj.ruta_archivo);
    if (!adj || !ruta || !existsSync(ruta)) throw new NotFoundException('Adjunto no encontrado');
    res.download(ruta, adj.nombre_archivo);
  }
}
