/**
 * Reglas de negocio de ServiGest (funciones puras, sin acceso a la BD).
 * Se usan desde los servicios y se prueban en reglas-negocio.spec.ts.
 *
 * Los nombres de estado coinciden con la tabla `estados` del script
 * database/01_schema.sql + 02_seed.sql (Parte 1).
 */
import {
  BadRequestException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';

export const ESTADO = {
  REGISTRADA: 'Registrada',
  APROBADA: 'Aprobada',
  ASIGNADA: 'Asignada',
  EN_PROCESO: 'En proceso',
  PENDIENTE_INFO: 'Pendiente de información',
  RESUELTA: 'Resuelta',
  CERRADA: 'Cerrada',
  CANCELADA: 'Cancelada',
} as const;
export type EstadoNombre = (typeof ESTADO)[keyof typeof ESTADO];

/** Estados en los que la solicitud cuenta como carga de trabajo del técnico. */
export const ESTADOS_ABIERTOS: EstadoNombre[] = [
  ESTADO.REGISTRADA,
  ESTADO.APROBADA,
  ESTADO.ASIGNADA,
  ESTADO.EN_PROCESO,
  ESTADO.PENDIENTE_INFO,
];

/** Estados desde los que se puede (re)asignar un técnico. */
export const ESTADOS_ASIGNABLES: EstadoNombre[] = [
  ESTADO.APROBADA,
  ESTADO.ASIGNADA,
  ESTADO.EN_PROCESO,
  ESTADO.PENDIENTE_INFO,
];

const { ADMIN, COORDINADOR, TECNICO, CLIENTE } = RoleNombre;

export interface Transicion {
  desde: EstadoNombre;
  hacia: EstadoNombre;
  roles: RoleNombre[];
  requiereComentario?: boolean;
  requiereResolucion?: boolean;
  reapertura?: boolean;
}

/**
 * Máquina de estados. "Asignada" no aparece como destino: solo se llega
 * a ella creando una asignación (POST /asignaciones).
 */
export const TRANSICIONES: Transicion[] = [
  { desde: ESTADO.REGISTRADA, hacia: ESTADO.APROBADA, roles: [ADMIN, COORDINADOR] },
  { desde: ESTADO.REGISTRADA, hacia: ESTADO.CANCELADA, roles: [ADMIN, COORDINADOR, CLIENTE], requiereComentario: true },
  { desde: ESTADO.APROBADA, hacia: ESTADO.CANCELADA, roles: [ADMIN, COORDINADOR], requiereComentario: true },
  { desde: ESTADO.ASIGNADA, hacia: ESTADO.EN_PROCESO, roles: [TECNICO] },
  { desde: ESTADO.ASIGNADA, hacia: ESTADO.CANCELADA, roles: [ADMIN, COORDINADOR], requiereComentario: true },
  { desde: ESTADO.EN_PROCESO, hacia: ESTADO.PENDIENTE_INFO, roles: [TECNICO], requiereComentario: true },
  { desde: ESTADO.EN_PROCESO, hacia: ESTADO.RESUELTA, roles: [TECNICO], requiereResolucion: true },
  { desde: ESTADO.PENDIENTE_INFO, hacia: ESTADO.EN_PROCESO, roles: [TECNICO, CLIENTE], requiereComentario: true },
  { desde: ESTADO.RESUELTA, hacia: ESTADO.CERRADA, roles: [ADMIN, COORDINADOR], requiereResolucion: true },
  { desde: ESTADO.RESUELTA, hacia: ESTADO.EN_PROCESO, roles: [ADMIN, COORDINADOR, CLIENTE], requiereComentario: true },
  { desde: ESTADO.CERRADA, hacia: ESTADO.EN_PROCESO, roles: [ADMIN], requiereComentario: true, reapertura: true },
];

const textoValido = (t?: string | null, min = 5) => !!t && t.trim().length >= min;

/**
 * Reglas 1, 2 y 4: transición permitida para el rol, cierre solo con
 * resolución documentada y reapertura solo autorizada y justificada.
 */
export function validarTransicion(params: {
  actual: string;
  nuevo: string;
  rol: RoleNombre;
  comentario?: string | null;
  resolucion?: string | null;
  resolucionExistente?: string | null;
}): Transicion {
  const { actual, nuevo, rol, comentario, resolucion, resolucionExistente } = params;
  if (actual === nuevo) {
    throw new BadRequestException(`La solicitud ya está en estado ${actual}`);
  }
  const candidatas = TRANSICIONES.filter((t) => t.desde === actual && t.hacia === nuevo);
  if (!candidatas.length) {
    throw new UnprocessableEntityException(`Transición no permitida: ${actual} → ${nuevo}`);
  }
  const t = candidatas.find((c) => c.roles.includes(rol));
  if (!t) {
    if (actual === ESTADO.CERRADA) {
      throw new ForbiddenException('Solo un administrador puede reabrir una solicitud cerrada');
    }
    throw new ForbiddenException(`El rol ${rol} no puede cambiar de ${actual} a ${nuevo}`);
  }
  if (t.requiereResolucion && !textoValido(resolucion, 10) && !textoValido(resolucionExistente, 10)) {
    throw new UnprocessableEntityException(
      nuevo === ESTADO.CERRADA
        ? 'No se puede cerrar una solicitud sin resolución documentada'
        : 'Debe documentar la resolución (mínimo 10 caracteres)',
    );
  }
  if (t.requiereComentario && !textoValido(comentario)) {
    throw new UnprocessableEntityException(
      t.reapertura
        ? 'La reapertura requiere una justificación (mínimo 5 caracteres)'
        : 'Esta transición requiere un comentario (mínimo 5 caracteres)',
    );
  }
  return t;
}

/** Regla 3: la fecha límite se calcula con el plazo (SLA) de la prioridad. */
export function calcularFechaLimite(fechaRegistro: Date, plazoHoras: number): Date {
  if (!Number.isFinite(plazoHoras) || plazoHoras <= 0) {
    throw new BadRequestException('La prioridad no tiene un plazo válido');
  }
  return new Date(fechaRegistro.getTime() + plazoHoras * 3_600_000);
}

/** Estado de vencimiento para alertas (vencida / próxima a vencer). */
export function estadoPlazo(
  fechaLimite: Date,
  plazoHoras: number,
  estado: string,
  ahora = new Date(),
): { vencida: boolean; proximaAVencer: boolean } {
  const abierta = (ESTADOS_ABIERTOS as string[]).includes(estado);
  const restante = fechaLimite.getTime() - ahora.getTime();
  return {
    vencida: abierta && restante < 0,
    proximaAVencer: abierta && restante >= 0 && restante < 0.25 * plazoHoras * 3_600_000,
  };
}

/**
 * Regla 5: un técnico solo recibe la solicitud si está activo y disponible,
 * tiene la especialidad que exige la categoría y no superó su carga máxima.
 */
export function validarTecnicoAsignable(params: {
  activo: boolean;
  disponible: boolean;
  especialidades: number[];
  especialidadRequerida: number;
  cargaActual: number;
  cargaMaxima: number;
}): void {
  const { activo, disponible, especialidades, especialidadRequerida, cargaActual, cargaMaxima } = params;
  if (!activo || !disponible) {
    throw new UnprocessableEntityException('El técnico no está disponible');
  }
  if (!especialidades.includes(especialidadRequerida)) {
    throw new UnprocessableEntityException('El técnico no tiene la especialidad requerida por la categoría');
  }
  if (cargaActual >= cargaMaxima) {
    throw new UnprocessableEntityException(`El técnico alcanzó su carga máxima (${cargaMaxima})`);
  }
}

/** Regla 6: solo se asigna en estados operativos; reasignar exige justificación. */
export function validarEstadoAsignacion(estado: string, esReasignacion: boolean, motivo?: string): void {
  if (!(ESTADOS_ASIGNABLES as string[]).includes(estado)) {
    throw new UnprocessableEntityException(
      estado === ESTADO.REGISTRADA
        ? 'La solicitud debe estar aprobada antes de asignar un técnico'
        : `No se puede asignar una solicitud en estado ${estado}`,
    );
  }
  if (!esReasignacion && estado !== ESTADO.APROBADA) {
    throw new UnprocessableEntityException('Solo se asignan por primera vez solicitudes aprobadas');
  }
  if (esReasignacion && !textoValido(motivo, 10)) {
    throw new UnprocessableEntityException('La reasignación requiere una justificación (mínimo 10 caracteres)');
  }
}
