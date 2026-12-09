/**
 * Pruebas de integración de endpoints.
 * Requieren la base `servigest` cargada con database/crear_bd.ps1 (datos semilla)
 * y la variable DATABASE_URL del archivo .env.
 */
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { config } from 'dotenv';
config({ quiet: true });
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { validationExceptionFactory } from '../src/common/pipes/validation-es';

const CLAVE = 'Clave123*';

describe('API ServiGest (integración)', () => {
  let app: INestApplication<App>;
  const tokens: Record<string, string> = {};

  const login = async (email: string) => {
    const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: CLAVE }).expect(200);
    return res.body.accessToken as string;
  };
  const auth = (rol: string) => ({ Authorization: `Bearer ${tokens[rol]}` });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, exceptionFactory: validationExceptionFactory }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    tokens.admin = await login('admin@servigest.ec');
    tokens.coord = await login('coordinador@servigest.ec');
    tokens.tecnico = await login('tecnico1@servigest.ec');
    tokens.cliente1 = await login('cliente1@empresa1.ec');
    tokens.cliente2 = await login('cliente2@empresa2.ec');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Autenticación', () => {
    it('GET /api/health responde ok con la base disponible', () =>
      request(app.getHttpServer())
        .get('/api/health')
        .expect(200)
        .expect((r) => expect(r.body.database).toBe('up')));

    it('POST /api/auth/login con credenciales válidas entrega un JWT y el rol', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'coordinador@servigest.ec', password: CLAVE })
        .expect(200);
      expect(res.body.accessToken.split('.')).toHaveLength(3);
      expect(res.body.user.rol).toBe('coordinador');
    });

    it('POST /api/auth/login con clave errada responde 401 con el formato de error común', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'coordinador@servigest.ec', password: 'Incorrecta1*' })
        .expect(401);
      expect(res.body.error).toMatchObject({ code: 401, message: expect.any(String) });
    });

    it('una ruta protegida sin token responde 401', () => request(app.getHttpServer()).get('/api/solicitudes').expect(401));

    it('el registro de usuarios está restringido al administrador', () =>
      request(app.getHttpServer())
        .post('/api/auth/register')
        .set(auth('cliente1'))
        .send({ email: 'x@x.ec', password: CLAVE, nombre: 'X', apellido: 'Y', rol: 'administrador' })
        .expect(403));
  });

  describe('Solicitudes', () => {
    it('lista con paginación', async () => {
      const res = await request(app.getHttpServer()).get('/api/solicitudes?page=1&limit=2').set(auth('admin')).expect(200);
      expect(res.body.data.length).toBeLessThanOrEqual(2);
      expect(res.body).toMatchObject({ page: 1, limit: 2, total: expect.any(Number) });
    });

    it('filtra por estado', async () => {
      const res = await request(app.getHttpServer()).get('/api/solicitudes?estado=Registrada').set(auth('admin')).expect(200);
      for (const s of res.body.data) expect(s.estadoNombre).toBe('Registrada');
    });

    it('el cliente solo ve sus propias solicitudes y recibe 403 en las ajenas', async () => {
      const propias = await request(app.getHttpServer()).get('/api/solicitudes?limit=100').set(auth('cliente1')).expect(200);
      const ajenas = await request(app.getHttpServer()).get('/api/solicitudes?limit=100').set(auth('cliente2')).expect(200);
      const idsPropios = new Set(propias.body.data.map((s: { id: number }) => s.id));
      const ajena = ajenas.body.data.find((s: { id: number }) => !idsPropios.has(s.id));
      expect(ajena).toBeDefined();
      await request(app.getHttpServer()).get(`/api/solicitudes/${ajena.id}`).set(auth('cliente1')).expect(403);
    });

    it('valida la descripción mínima con mensajes en español (400)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/solicitudes')
        .set(auth('cliente1'))
        .send({ categoriaId: 1, prioridad: 'Media', descripcion: 'corta' })
        .expect(400);
      expect(JSON.stringify(res.body.error)).toMatch(/descripcion/i);
    });

    describe('flujo completo de una solicitud', () => {
      let id: number;

      it('el cliente registra una solicitud con fecha límite según el SLA', async () => {
        const sedes = await request(app.getHttpServer()).get('/api/catalogos/sedes').set(auth('cliente1')).expect(200);
        const categorias = await request(app.getHttpServer()).get('/api/catalogos/categorias').set(auth('cliente1')).expect(200);
        const res = await request(app.getHttpServer())
          .post('/api/solicitudes')
          .set(auth('cliente1'))
          .send({
            sedeId: sedes.body.data[0].id,
            categoriaId: categorias.body.data[0].id,
            prioridad: 'Alta',
            descripcion: 'Prueba de integración: el equipo no enciende desde esta mañana.',
          })
          .expect(201);
        id = res.body.id;
        expect(res.body.estadoNombre).toBe('Registrada');
        expect(res.body.codigo).toMatch(/^SOL-\d{4}-\d{4}$/);
        const horas = (new Date(res.body.fechaLimite).getTime() - new Date(res.body.fechaRegistro).getTime()) / 3.6e6;
        expect(Math.round(horas)).toBe(8);
      });

      it('el cliente no puede aprobar su solicitud (403)', () =>
        request(app.getHttpServer()).put(`/api/solicitudes/${id}/estado`).set(auth('cliente1')).send({ estado: 'Aprobada' }).expect(403));

      it('no se puede asignar una solicitud sin aprobar (422)', async () => {
        const cand = await request(app.getHttpServer()).get(`/api/asignaciones/candidatos/${id}`).set(auth('coord')).expect(200);
        const apto = cand.body.find((t: { apto: boolean }) => t.apto) ?? cand.body[0];
        await request(app.getHttpServer())
          .post('/api/asignaciones')
          .set(auth('coord'))
          .send({ solicitudId: id, tecnicoId: apto.id, motivo: 'Asignación de prueba' })
          .expect(422);
      });

      it('el coordinador aprueba y asigna un técnico con la especialidad', async () => {
        await request(app.getHttpServer()).put(`/api/solicitudes/${id}/estado`).set(auth('coord')).send({ estado: 'Aprobada' }).expect(200);
        const cand = await request(app.getHttpServer()).get(`/api/asignaciones/candidatos/${id}`).set(auth('coord')).expect(200);
        const noApto = cand.body.find((t: { apto: boolean }) => !t.apto);
        if (noApto) {
          await request(app.getHttpServer())
            .post('/api/asignaciones')
            .set(auth('coord'))
            .send({ solicitudId: id, tecnicoId: noApto.id, motivo: 'Asignación de prueba' })
            .expect(422);
        }
        const apto = cand.body.find((t: { apto: boolean; disponible: boolean }) => t.apto && t.disponible);
        expect(apto).toBeDefined();
        await request(app.getHttpServer()).post('/api/asignaciones').set(auth('coord')).send({ solicitudId: id, tecnicoId: apto.id, motivo: 'Asignación de prueba' }).expect(201);
        const det = await request(app.getHttpServer()).get(`/api/solicitudes/${id}`).set(auth('coord')).expect(200);
        expect(det.body.estadoNombre).toBe('Asignada');
      });

      it('no se puede cerrar sin resolución documentada (422)', () =>
        request(app.getHttpServer())
          .put(`/api/solicitudes/${id}/estado`)
          .set(auth('admin'))
          .send({ estado: 'Cerrada' })
          .expect((r) => expect([403, 422]).toContain(r.status)));

      it('el historial registra cada cambio y no se puede eliminar la solicitud', async () => {
        const hist = await request(app.getHttpServer()).get(`/api/solicitudes/${id}/historial`).set(auth('admin')).expect(200);
        expect(hist.body.length).toBeGreaterThanOrEqual(3);
        await request(app.getHttpServer()).delete(`/api/solicitudes/${id}`).set(auth('admin')).expect(422);
      });
    });
  });

  describe('Cuentas: autorregistro, confirmación de correo y recuperación', () => {
    // Sin SMTP_HOST, el MailService guarda cada correo como HTML en MAIL_OUTBOX_DIR.
    const bandeja = resolve(process.env.MAIL_OUTBOX_DIR ?? 'outbox');
    const sufijo = Date.now().toString().slice(-7);
    const email = `e2e${sufijo}@prueba.ec`;
    const enlace = (ruta: string) => {
      const archivos = readdirSync(bandeja).filter((f) => f.includes(email)).sort();
      const html = readFileSync(join(bandeja, archivos[archivos.length - 1]), 'utf8');
      return html.match(new RegExp(`${ruta}\\?token=([a-f0-9]+)`))?.[1] as string;
    };
    const registro = {
      ruc: `09${sufijo.padStart(8, '0')}001`, razonSocial: 'Empresa E2E', nombre: 'Prueba', apellido: 'Integración',
      email, password: 'Registro2026*',
    };

    it('POST /api/auth/registro es público y crea la cuenta pendiente de confirmar', async () => {
      const res = await request(app.getHttpServer()).post('/api/auth/registro').send(registro).expect(201);
      expect(res.body.email).toBe(email);
    });

    it('rechaza un correo ya registrado (409)', () =>
      request(app.getHttpServer())
        .post('/api/auth/registro')
        .send({ ...registro, ruc: `09${(Number(sufijo) + 1).toString().padStart(8, '0')}001` })
        .expect(409));

    it('no permite ingresar sin confirmar el correo (403)', () =>
      request(app.getHttpServer()).post('/api/auth/login').send({ email, password: registro.password }).expect(403));

    it('confirma el correo con el enlace enviado y el enlace no se reutiliza', async () => {
      const token = enlace('verificar-correo');
      await request(app.getHttpServer()).post('/api/auth/verificar-correo').send({ token }).expect(200);
      await request(app.getHttpServer()).post('/api/auth/verificar-correo').send({ token }).expect(400);
      const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: registro.password }).expect(200);
      expect(res.body.user.rol).toBe('cliente');
    });

    it('forgot-password responde igual exista o no el correo', async () => {
      const a = await request(app.getHttpServer()).post('/api/auth/forgot-password').send({ email }).expect(200);
      const b = await request(app.getHttpServer()).post('/api/auth/forgot-password').send({ email: 'nadie@prueba.ec' }).expect(200);
      expect(a.body.message).toBe(b.body.message);
    });

    it('restablece la contraseña con el enlace del correo, una sola vez', async () => {
      const token = enlace('restablecer-password');
      await request(app.getHttpServer()).post('/api/auth/reset-password').send({ token, password: 'Nueva2026*' }).expect(200);
      await request(app.getHttpServer()).post('/api/auth/reset-password').send({ token, password: 'Otra2026*' }).expect(400);
      await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: registro.password }).expect(401);
      await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: 'Nueva2026*' }).expect(200);
    });
  });

  describe('Indicadores', () => {
    it('GET /api/dashboard/indicadores entrega los indicadores para el coordinador', async () => {
      const res = await request(app.getHttpServer()).get('/api/dashboard/indicadores').set(auth('coord')).expect(200);
      expect(res.body).toHaveProperty('solicitudesPorEstado');
      expect(res.body).toHaveProperty('cargaPorTecnico');
      expect(res.body).toHaveProperty('resumen');
    });
  });
});
