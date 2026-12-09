# ServiGest Ecuador — Frontend (Partes 3 y 4)

SPA en **React 18 + Vite** para la plataforma de gestión de solicitudes de servicios técnicos.
Componentes funcionales y Hooks, rutas protegidas por rol, formularios validados, consumo asíncrono
de la API REST (axios) e interfaz responsiva con estados de carga, error y ausencia de datos.

## Requisitos
- Node.js 18 o superior (https://nodejs.org)
- Backend en ejecución (por defecto `http://localhost:3000/api`; ver el README de la raíz)

## Instalación y ejecución
```bash
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npm run dev                 # http://localhost:5173
npm run build               # compilación de producción en dist/
```

### Variables de entorno
| Variable | Descripción |
|---|---|
| `VITE_API_URL` | URL base de la API REST |

Usuarios de prueba (clave `Clave123*`): `admin@servigest.ec`, `coordinador@servigest.ec`,
`tecnico1@servigest.ec`, `cliente1@empresa1.ec`. En desarrollo, la pantalla de ingreso muestra accesos rápidos.

## Estructura
```
src/
├── api/            Capa de acceso a la API (único punto que habla con el backend)
│   ├── client.js       axios + JWT + normalización de errores HTTP / red
│   └── services.js     servicios por recurso y adaptación del formato del backend
├── config/constants.js Roles, estados, prioridades, transiciones y menú por rol
├── context/        AuthContext (sesión JWT), ToastContext (alertas), NotificacionesContext (Socket.IO)
├── hooks/          useFetch, useForm, useOnlineStatus, useDebounce
├── routes/         ProtectedRoute (sesión + rol) y PublicOnlyRoute
├── components/     Layout, Modal, FormField, Pagination, Feedback (spinner, error, vacío, badges)
├── pages/
│   ├── auth/           Login, Recuperar contraseña
│   ├── solicitudes/    Listado, Nueva, Detalle, modales de estado y asignación
│   ├── admin/          CRUD genérico de catálogos (clientes, técnicos, especialidades, categorías, usuarios)
│   └── Inicio, Panel (indicadores), Perfil, 403, 404
└── utils/          validadores (cédula/RUC Ecuador, correo, contraseña…) y formato
```

## Mapa de rutas y protección por rol
| Ruta | Admin | Coordinador | Técnico | Cliente |
|---|:-:|:-:|:-:|:-:|
| `/login`, `/registro`, `/recuperar-password` | públicas (solo sin sesión) ||||
| `/verificar-correo`, `/restablecer-password` | públicas (destino de los enlaces del correo) ||||
| `/` Inicio | ✔ | ✔ | ✔ | ✔ |
| `/solicitudes` (listado filtrado y paginado) | ✔ todas | ✔ todas | ✔ asignadas | ✔ propias |
| `/solicitudes/:id` (detalle + historial) | ✔ | ✔ | ✔ | ✔ |
| `/solicitudes/nueva` | ✔ | ✔ | ✘ | ✔ |
| `/panel` indicadores | ✔ | ✔ | ✔ propios | ✔ propios |
| `/admin/clientes`, `/admin/tecnicos` | ✔ | ✔ (sin eliminar) | ✘ | ✘ |
| `/admin/especialidades`, `/admin/categorias`, `/admin/usuarios` | ✔ | ✘ | ✘ | ✘ |
| `/perfil` | ✔ | ✔ | ✔ | ✔ |

- Sin sesión → redirección a `/login` (vuelve a la ruta pedida tras ingresar).
- Rol no autorizado → `/403`. El menú lateral solo muestra opciones del rol.
- Token vencido (401 del backend) → cierre de sesión automático con aviso.
- La interfaz **no reemplaza** la autorización del backend: solo oculta lo que el rol no puede hacer.

### Acciones por rol en el detalle de una solicitud
| Estado actual | Acción | Rol |
|---|---|---|
| Registrada | Aprobar / Cancelar | Admin, Coordinador (Cliente puede cancelar) |
| Aprobada | Asignar técnico | Admin, Coordinador |
| Asignada | Iniciar atención | Técnico |
| En proceso | Solicitar información / Marcar resuelta (exige resolución) | Técnico |
| Pendiente de información | Continuar (con respuesta) | Técnico, Cliente |
| Resuelta | Cerrar (exige resolución) / Reabrir a proceso | Admin, Coordinador |
| Cerrada | Reabrir (justificación obligatoria, auditada) | Admin |

## Formularios y validaciones
Hook propio `useForm` con validadores declarativos, validación al salir del campo y al enviar,
mensajes accesibles (`aria-invalid`, `aria-describedby`, `role="alert"`) y bloqueo de doble envío.
Los errores por campo devueltos por el backend (`details: { campo: "mensaje" }`) se muestran en el campo.

| Formulario | Validaciones |
|---|---|
| Login | correo válido, contraseña ≥ 8 |
| Recuperar contraseña | correo válido |
| Nueva solicitud | cliente (si no es Cliente), categoría, prioridad, sede, equipo, descripción 20–2000, adjuntos ≤ 3 PNG/JPG/PDF ≤ 5 MB |
| Cambio de estado | resolución ≥ 20 al resolver/cerrar; comentario 10–300 al cancelar, pedir información o reabrir |
| Asignación | técnico obligatorio y compatible; justificación ≥ 10 en reasignación |
| Clientes | RUC 13 dígitos terminado en 001, razón social, correo, teléfono EC |
| Técnicos | cédula EC (módulo 10), correo, especialidad, carga máxima 1–20 |
| Usuarios | nombre, correo, rol, contraseña segura (mayúscula, minúscula, número, ≥ 8) |
| Perfil | contraseña actual, nueva segura y distinta, confirmación |

## Estados de UI
- **Carga:** spinner / filas *skeleton* en tablas, botones deshabilitados con texto "Guardando…".
- **Fallo de conexión:** banner de "sin conexión" (`navigator.onLine`) y mensaje específico si el servidor no responde, con botón **Reintentar**.
- **Errores HTTP:** 400/403/404/409/422/500 traducidos a mensajes claros (o el `message` del backend).
- **Sin datos:** estados vacíos con acción sugerida.
- **Alertas:** toasts de éxito/error/advertencia con `aria-live`.

## Notificaciones en tiempo real
`NotificacionesContext` abre un Socket.IO contra `<servidor>/notificaciones` con el JWT. Cada cambio de estado,
asignación o reasignación que afecta al usuario llega como evento `nueva_notificacion`: aumenta el contador de la
campana del encabezado y muestra un aviso. Desde la campana se abre la solicitud y se marcan como leídas.

## Panel de indicadores (`/panel`)
Solicitudes por estado, carga por técnico (admin y coordinador), cumplimiento del SLA por prioridad, vencidas y
próximas a vencer, y tendencia de los últimos 6 meses, con filtro por rango de fechas. Cada rol ve solo sus datos.

## Integración con la API
Toda llamada pasa por `src/api/services.js`, que traduce el formato del backend (por ejemplo `estadoNombre`,
roles en minúscula) al que usan las páginas. La referencia completa de endpoints está en Swagger
(`http://localhost:3000/api/docs`). Los errores llegan como `{ error: { code, message, details } }` y
`client.js` los convierte en mensajes legibles.
