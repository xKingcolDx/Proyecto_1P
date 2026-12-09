# ServiGest Ecuador — Backend (Partes 2 y 4)

API REST en **NestJS 12 + Prisma + PostgreSQL** con autenticación JWT, control de acceso por rol,
reglas de negocio de solicitudes, notificaciones en tiempo real (Socket.IO) e indicadores.

## Ejecución
```powershell
copy .env.example .env       # DATABASE_URL, JWT_SECRET, PORT
npm install
npx prisma generate          # cliente Prisma a partir de prisma/schema.prisma
npm run start:dev            # http://localhost:3000/api
```
La base se crea con `..\database\crear_bd.ps1` (ver el README de la raíz). Documentación interactiva:
**http://localhost:3000/api/docs** (Swagger; use *Authorize* con el `accessToken` del login).

| Variable | Uso |
|---|---|
| `PORT` | Puerto HTTP (3000) |
| `DATABASE_URL` | `postgresql://usuario:clave@host:puerto/servigest?schema=public` |
| `JWT_SECRET` / `JWT_ACCESS_TTL` | Firma y duración (segundos) del token de acceso |
| `UPLOADS_DIR` | Carpeta de adjuntos (por defecto `uploads/`) |
| `FRONTEND_URL` | Dirección del frontend; arma los enlaces de los correos |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Servidor de correo. Vacío = los correos se guardan en `MAIL_OUTBOX_DIR` (`outbox/`) |
| `RESET_TOKEN_TTL_HOURS` / `VERIFY_TOKEN_TTL_HOURS` | Vigencia de los enlaces de recuperación (1 h) y de confirmación (24 h) |

## Estructura
```
src/
├── main.ts                 prefijo /api, ValidationPipe (mensajes en español), filtro global de errores, Swagger
├── common/
│   ├── filters/            AllExceptionsFilter → { error: { code, message, details, path, timestamp } }
│   ├── decorators/        @Roles, @CurrentUser (guards JWT y de rol en modules/auth)
│   ├── pipes/              traducción de mensajes de class-validator
│   └── utils/ecuador.ts    validación de cédula (módulo 10) y RUC
└── modules/
    ├── auth/               login (bcrypt + JWT), refresh, cambio y recuperación de contraseña
    ├── solicitudes/        CRUD, filtros, paginación, cambio de estado, historial, adjuntos
    │   └── reglas-negocio.ts  reglas puras (transiciones, SLA, elegibilidad del técnico…)
    ├── asignaciones/       asignar, reasignar (justificada), desasignar, candidatos por especialidad y carga
    ├── clientes/ tecnicos/ usuarios/ catalogos/   mantenimiento
    ├── mail/               envío de correos (nodemailer/SMTP o bandeja local outbox/)
    ├── notificaciones/     persistencia + gateway Socket.IO (namespace /notificaciones)
    └── dashboard/          indicadores por estado, prioridad, técnico, SLA y tendencia
```

## Endpoints principales
| Método | Ruta | Roles |
|---|---|---|
| POST | `/api/auth/login` | público (403 si el correo no está confirmado) |
| POST | `/api/auth/registro` | público: crea un cliente y envía el enlace de confirmación |
| POST | `/api/auth/verificar-correo` `{ token }` · `/api/auth/reenviar-verificacion` `{ email }` | público |
| POST | `/api/auth/forgot-password` `{ email }` · `/api/auth/reset-password` `{ token, password }` | público |
| GET | `/api/auth/me` · PUT `/api/auth/password` | autenticado |
| GET | `/api/solicitudes?page&limit&estado&prioridad&categoriaId&clienteId&tecnicoId&fechaDesde&fechaHasta&vencidas&search` | todos (cada rol ve lo suyo) |
| POST | `/api/solicitudes` | admin, coordinador, cliente |
| GET | `/api/solicitudes/:id` · `/:id/historial` | con acceso a la solicitud |
| PUT | `/api/solicitudes/:id/estado` `{ estado, comentario?, resolucion? }` | según la transición |
| POST | `/api/solicitudes/:id/adjuntos` (multipart, ≤ 3, PNG/JPG/PDF ≤ 5 MB) | con acceso |
| GET | `/api/asignaciones/candidatos/:solicitudId` | admin, coordinador |
| POST | `/api/asignaciones` `{ solicitudId, tecnicoId, motivo }` | admin, coordinador |
| PUT | `/api/asignaciones/:id/reasignar` `{ tecnicoId, motivo }` | admin, coordinador |
| GET | `/api/dashboard/indicadores?fechaDesde&fechaHasta` | todos |
| CRUD | `/api/clientes`, `/api/tecnicos`, `/api/usuarios`, `/api/catalogos/*` | admin (coordinador lee) |
| GET | `/api/health` | público |

### Códigos de respuesta
`400` datos inválidos · `401` sin sesión o token vencido · `403` rol sin permiso o recurso ajeno ·
`404` no existe · `409` duplicado · `422` regla de negocio incumplida · `500` error no controlado (sin detalles internos).

## Tiempo real
Cliente Socket.IO a `http://localhost:3000/notificaciones` con `auth: { token }`. El servidor emite
`nueva_notificacion` al usuario afectado cuando se registra, aprueba, asigna, reasigna o cambia de estado
una solicitud.

## Pruebas
```powershell
npm test            # unitarias (src/**/*.spec.ts): reglas de negocio, validación de cédula/RUC, health
npm run test:e2e    # integración (test/app.e2e-spec.ts) contra la base semilla
```
