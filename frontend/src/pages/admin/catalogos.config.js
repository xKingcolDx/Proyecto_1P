// Configuración declarativa de cada catálogo: columnas de la tabla y campos del formulario.
import {
  categoriasService, clientesService, especialidadesService, tecnicosService, usuariosService,
} from '../../api/services.js';
import {
  cedulaEc, email, integerRange, maxLength, minLength, phone, required, rucEc, strongPassword,
} from '../../utils/validators.js';
import { ROLE_LABELS, ROLES } from '../../config/constants.js';

const si = (v) => (v === false ? 'No' : 'Sí');

export const CATALOGOS = {
  clientes: {
    titulo: 'Clientes',
    singular: 'cliente',
    service: clientesService,
    columnas: [
      { key: 'ruc', label: 'RUC' },
      { key: 'razonSocial', label: 'Razón social' },
      { key: 'contacto', label: 'Contacto' },
      { key: 'email', label: 'Correo' },
      { key: 'telefono', label: 'Teléfono' },
      { key: 'sedes', label: 'Sedes', render: (r) => r.sedes?.length ?? 0 },
      { key: 'activo', label: 'Activo', render: (r) => si(r.activo) },
    ],
    campos: [
      // El RUC identifica al cliente y no se modifica después del registro.
      { name: 'ruc', label: 'RUC', required: true, rules: [required(), rucEc()], inputMode: 'numeric', maxLength: 13, soloCrear: true },
      { name: 'razonSocial', label: 'Razón social', required: true, rules: [required(), minLength(3), maxLength(150)] },
      { name: 'nombre', label: 'Nombre del contacto', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'apellido', label: 'Apellido del contacto', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'email', label: 'Correo de acceso', type: 'email', required: true, rules: [required(), email()] },
      { name: 'password', label: 'Contraseña inicial', type: 'password', required: true, rules: [required(), strongPassword()], soloCrear: true, autoComplete: 'new-password' },
      { name: 'telefono', label: 'Teléfono', required: true, rules: [required(), phone()], inputMode: 'tel' },
      { name: 'direccion', label: 'Dirección', rules: [maxLength(200)], span: true },
      { name: 'activo', label: 'Registro vigente', type: 'checkbox', default: true },
    ],
  },

  tecnicos: {
    titulo: 'Técnicos',
    singular: 'técnico',
    service: tecnicosService,
    opciones: { especialidadIds: especialidadesService },
    columnas: [
      { key: 'cedula', label: 'Cédula' },
      { key: 'nombreCompleto', label: 'Nombre' },
      { key: 'especialidades', label: 'Especialidades', render: (r) => r.especialidades?.map((e) => e.nombre).join(', ') || '—' },
      { key: 'cargaActual', label: 'Carga', render: (r) => `${r.cargaActual ?? 0}/${r.cargaMaxima}` },
      { key: 'disponible', label: 'Disponible', render: (r) => si(r.disponible) },
    ],
    campos: [
      // La cédula identifica al técnico y no se modifica después del registro.
      { name: 'cedula', label: 'Cédula', required: true, rules: [required(), cedulaEc()], inputMode: 'numeric', maxLength: 10, soloCrear: true },
      { name: 'nombre', label: 'Nombres', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'apellido', label: 'Apellidos', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'email', label: 'Correo de acceso', type: 'email', required: true, rules: [required(), email()] },
      { name: 'password', label: 'Contraseña inicial', type: 'password', required: true, rules: [required(), strongPassword()], soloCrear: true, autoComplete: 'new-password' },
      { name: 'telefono', label: 'Teléfono', rules: [phone()], inputMode: 'tel' },
      {
        name: 'especialidadIds', label: 'Especialidades', as: 'checklist', required: true, optionsFrom: 'especialidadIds',
        rules: [(v) => (!v || v.length === 0 ? 'Selecciona al menos una especialidad' : null)],
      },
      { name: 'cargaMaxima', label: 'Carga máxima (solicitudes abiertas)', type: 'number', required: true, rules: [required(), integerRange(1, 20)], default: 5, numeric: true },
      { name: 'disponible', label: 'Disponible para asignaciones', type: 'checkbox', default: true },
      { name: 'activo', label: 'Registro vigente', type: 'checkbox', default: true },
    ],
  },

  especialidades: {
    titulo: 'Especialidades',
    singular: 'especialidad',
    service: especialidadesService,
    columnas: [
      { key: 'nombre', label: 'Nombre' },
      { key: 'descripcion', label: 'Descripción' },
      { key: 'activo', label: 'Activo', render: (r) => si(r.activo) },
    ],
    campos: [
      { name: 'nombre', label: 'Nombre', required: true, rules: [required(), minLength(3), maxLength(80)] },
      { name: 'descripcion', label: 'Descripción', as: 'textarea', rules: [maxLength(200)], span: true },
      { name: 'activo', label: 'Registro vigente', type: 'checkbox', default: true },
    ],
  },

  categorias: {
    titulo: 'Categorías de servicio',
    singular: 'categoría',
    service: categoriasService,
    opciones: { especialidadId: especialidadesService },
    columnas: [
      { key: 'nombre', label: 'Nombre' },
      { key: 'especialidadId', label: 'Especialidad requerida', render: (r, op) => r.especialidad?.nombre || op.especialidadId?.find((e) => e.id === r.especialidadId)?.nombre || '—' },
      { key: 'activo', label: 'Activo', render: (r) => si(r.activo) },
    ],
    campos: [
      { name: 'nombre', label: 'Nombre', required: true, rules: [required(), minLength(3), maxLength(80)] },
      { name: 'especialidadId', label: 'Especialidad requerida', as: 'select', required: true, rules: [required()], optionsFrom: 'especialidadId', numeric: true },
      { name: 'descripcion', label: 'Descripción', as: 'textarea', rules: [maxLength(200)], span: true },
      { name: 'activo', label: 'Registro vigente', type: 'checkbox', default: true },
    ],
  },

  usuarios: {
    titulo: 'Usuarios',
    singular: 'usuario',
    service: usuariosService,
    columnas: [
      { key: 'nombreCompleto', label: 'Nombre' },
      { key: 'email', label: 'Correo' },
      { key: 'rol', label: 'Rol', render: (r) => ROLE_LABELS[r.rol?.nombre || r.rol] || r.rol },
      { key: 'activo', label: 'Activo', render: (r) => si(r.activo) },
    ],
    campos: [
      { name: 'nombre', label: 'Nombres', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'apellido', label: 'Apellidos', required: true, rules: [required(), minLength(2), maxLength(80)] },
      { name: 'email', label: 'Correo', type: 'email', required: true, rules: [required(), email()] },
      // Clientes y técnicos se crean en sus propias pantallas (necesitan RUC o cédula).
      {
        name: 'rol', label: 'Rol', as: 'select', required: true, rules: [required()], soloCrear: true,
        hint: 'Los clientes y técnicos se registran desde sus propias opciones del menú.',
        options: [ROLES.ADMIN, ROLES.COORD].map((value) => ({ value, label: ROLE_LABELS[value] })),
      },
      // Solo se pide al crear; el hash lo genera el backend con bcrypt.
      { name: 'password', label: 'Contraseña inicial', type: 'password', required: true, rules: [required(), strongPassword()], soloCrear: true, autoComplete: 'new-password' },
      { name: 'activo', label: 'Usuario activo', type: 'checkbox', default: true },
    ],
  },
};
