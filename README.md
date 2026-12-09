# ServiGest Ecuador

Plataforma web para gestionar solicitudes de servicios técnicos: registro por el cliente, aprobación,
asignación al técnico según especialidad y carga, atención con historial inalterable, cierre con
resolución documentada, notificaciones en tiempo real e indicadores operativos.

Proyecto Integrador — Desarrollo de Aplicaciones Web Avanzado (DAWA), Universidad de Guayaquil.

| Parte | Contenido | Carpeta |
|---|---|---|
| 1 | Modelo de datos, diagramas lógico y físico, DDL, semilla y script de despliegue en PostgreSQL | [`database/`](database) |
| 2 | API REST en NestJS: JWT + bcrypt, reglas de negocio, errores centralizados, Swagger | [`backend/`](backend) |
| 3 | SPA en React 18 + Vite con rutas por rol | [`frontend/`](frontend) |
| 4 | Notificaciones en tiempo real (WebSocket), panel de indicadores, pruebas, documentación | `backend/`, `frontend/`, [`docs/`](docs) |

## Arquitectura por capas

```mermaid
flowchart LR
  subgraph Cliente["Capa de presentación — React (navegador)"]
    UI[Páginas y componentes] --> CTX[Contextos: Auth, Toast, Notificaciones]
    UI --> API[api/services.js + client.js axios]
  end
  subgraph Servidor["Capa de aplicación — NestJS"]
    direction TB
    MW[ValidationPipe · JwtAuthGuard · RolesGuard · AllExceptionsFilter]
    C[Controladores REST /api/*]
    S[Servicios + reglas-negocio.ts]
    GW[Gateway Socket.IO /notificaciones]
    MW --> C --> S
    S --> GW
  end
  subgraph Datos["Capa de datos"]
    P[Prisma ORM] --> DB[(PostgreSQL servigest)]
    FS[(uploads/ adjuntos)]
  end
  API -- "HTTP JSON + Bearer JWT" --> MW
  CTX -- "WebSocket (token JWT)" --> GW
  S --> P
  S --> FS
```

- **Presentación:** solo muestra lo que el rol puede hacer; nunca reemplaza la autorización del servidor.
- **Aplicación:** cada petición pasa por validación (mensajes en español), autenticación JWT y control de rol.
  Las reglas de negocio puras viven en `backend/src/modules/solicitudes/reglas-negocio.ts` y se prueban sin base de datos.
  Todo error sale con el mismo formato: `{ "error": { code, message, details, path, timestamp } }`.
- **Datos:** PostgreSQL con restricciones e índices propios (el historial de estados es inalterable por *trigger*,
  el cierre exige resolución por `CHECK`, una sola asignación activa por solicitud).

## Puesta en marcha

Requisitos: **PostgreSQL 14+** (probado con 18) y **Node.js 18+**.

### 1. Base de datos
```powershell
cd database
.\crear_bd.ps1                      # localhost:5432, usuario postgres, base servigest
.\crear_bd.ps1 -Puerto 5433         # si PostgreSQL escucha en otro puerto
```
El script elimina y vuelve a crear la base, ejecuta `01_schema.sql`, `02_seed.sql` y `03_verificacion.sql`
(conteo de filas por tabla). Es reproducible: puede ejecutarse las veces que haga falta.

### 2. Backend
```powershell
cd backend
copy .env.example .env               # ajustar DATABASE_URL y JWT_SECRET
npm install
npx prisma generate
npm run start:dev                    # http://localhost:3000/api  ·  Swagger: http://localhost:3000/api/docs
```

### 3. Frontend
```powershell
cd frontend
copy .env.example .env               # VITE_API_URL=http://localhost:3000/api
npm install
npm run dev                          # http://localhost:5173
```

### Usuarios de prueba (clave `Clave123*`)
| Rol | Correo |
|---|---|
| Administrador | admin@servigest.ec |
| Coordinador | coordinador@servigest.ec |
| Técnico | tecnico1@servigest.ec, tecnico2@servigest.ec |
| Cliente | cliente1@empresa1.ec, cliente2@empresa2.ec |

## Cuentas de usuario y correo electrónico
- **Crear cuenta:** en la pantalla de ingreso, *Crear cuenta* registra a una empresa como **cliente**
  (RUC, razón social, contacto, correo y contraseña segura). La cuenta queda inactiva hasta que el usuario abre
  el enlace de confirmación que llega a su correo (vence en 24 h); así se valida que el correo es suyo.
  Las cuentas internas (administrador, coordinador, técnico) las crea el administrador desde el menú.
- **Recuperar contraseña:** *¿Olvidaste tu contraseña?* envía al correo un enlace de un solo uso (vence en 1 h)
  para elegir una contraseña nueva. La respuesta es la misma exista o no el correo, para no revelar qué cuentas existen.
- Los enlaces se guardan en la base solo como hash SHA-256; pedir un enlace nuevo anula el anterior.

### Configurar el envío de correos
En `backend/.env` complete las variables `SMTP_*` (ver `backend/.env.example`). Ejemplo con Gmail, usando una
*contraseña de aplicación* de la cuenta (no la contraseña normal):
```
FRONTEND_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=cuenta@gmail.com
SMTP_PASS=xxxxxxxxxxxxxxxx
MAIL_FROM="ServiGest Ecuador <cuenta@gmail.com>"
```
Si `SMTP_HOST` queda vacío (desarrollo), los correos no salen: se guardan como HTML en `backend/outbox/`
y el enlace se imprime en la consola del backend, para probar el flujo sin servidor de correo.

## Pruebas
```powershell
cd backend
npm test             # unitarias: reglas de negocio críticas (no requieren base)
npm run test:e2e     # integración de endpoints contra la base semilla (incluye registro y recuperación)
```
Las pruebas de integración crean una solicitud nueva en cada ejecución; para volver al estado inicial,
ejecute de nuevo `database\crear_bd.ps1`.

## Reglas de negocio implementadas
1. No se cierra (ni se marca resuelta) una solicitud sin resolución documentada.
2. Cada rol solo ejecuta sus transiciones de estado; no se saltan estados.
3. La fecha límite se calcula con el plazo (SLA) de la prioridad: Crítica 4 h, Alta 8 h, Media 24 h, Baja 72 h.
4. Solo el administrador reabre una solicitud cerrada, con justificación que queda en el historial.
5. Solo se asigna un técnico activo, disponible, con la especialidad requerida y bajo su carga máxima.
6. Solo se asignan solicitudes aprobadas; la reasignación exige justificación.
7. El historial de estados no se modifica ni se elimina; las solicitudes no se borran, se cancelan.
