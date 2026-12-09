import { ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import {
  ESTADO,
  calcularFechaLimite,
  estadoPlazo,
  validarEstadoAsignacion,
  validarTecnicoAsignable,
  validarTransicion,
} from './reglas-negocio';
import { cedulaValida, rucValido } from '../../common/utils/ecuador';

const { ADMIN, COORDINADOR, TECNICO, CLIENTE } = RoleNombre;

describe('Regla 1 — No se cierra una solicitud sin resolución documentada', () => {
  it('rechaza el cierre sin resolución', () => {
    expect(() => validarTransicion({ actual: ESTADO.RESUELTA, nuevo: ESTADO.CERRADA, rol: COORDINADOR })).toThrow(
      'No se puede cerrar una solicitud sin resolución documentada',
    );
  });
  it('acepta el cierre si la resolución ya estaba registrada', () => {
    expect(() =>
      validarTransicion({
        actual: ESTADO.RESUELTA,
        nuevo: ESTADO.CERRADA,
        rol: COORDINADOR,
        resolucionExistente: 'Se reemplazó el breaker dañado',
      }),
    ).not.toThrow();
  });
  it('el técnico no puede marcar Resuelta sin describir la resolución', () => {
    expect(() =>
      validarTransicion({ actual: ESTADO.EN_PROCESO, nuevo: ESTADO.RESUELTA, rol: TECNICO, resolucion: 'ok' }),
    ).toThrow(UnprocessableEntityException);
  });
});

describe('Regla 2 — Cada rol solo ejecuta las transiciones que le corresponden', () => {
  it('el coordinador aprueba una solicitud registrada', () => {
    expect(validarTransicion({ actual: ESTADO.REGISTRADA, nuevo: ESTADO.APROBADA, rol: COORDINADOR }).hacia).toBe(
      ESTADO.APROBADA,
    );
  });
  it('el cliente no puede aprobar', () => {
    expect(() => validarTransicion({ actual: ESTADO.REGISTRADA, nuevo: ESTADO.APROBADA, rol: CLIENTE })).toThrow(
      ForbiddenException,
    );
  });
  it('el técnico no puede cerrar', () => {
    expect(() =>
      validarTransicion({ actual: ESTADO.RESUELTA, nuevo: ESTADO.CERRADA, rol: TECNICO, resolucion: 'x'.repeat(20) }),
    ).toThrow(ForbiddenException);
  });
  it('no se salta estados (Registrada → Resuelta)', () => {
    expect(() => validarTransicion({ actual: ESTADO.REGISTRADA, nuevo: ESTADO.RESUELTA, rol: ADMIN })).toThrow(
      'Transición no permitida',
    );
  });
  it('a "Asignada" solo se llega asignando un técnico', () => {
    expect(() => validarTransicion({ actual: ESTADO.APROBADA, nuevo: ESTADO.ASIGNADA, rol: ADMIN })).toThrow(
      UnprocessableEntityException,
    );
  });
});

describe('Regla 3 — La fecha límite se calcula con el plazo de la prioridad', () => {
  const registro = new Date('2026-12-08T10:00:00Z');
  it('suma las horas del SLA', () => {
    expect(calcularFechaLimite(registro, 8).toISOString()).toBe('2026-12-08T18:00:00.000Z');
    expect(calcularFechaLimite(registro, 72).toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });
  it('rechaza plazos inválidos', () => {
    expect(() => calcularFechaLimite(registro, 0)).toThrow();
  });
  it('marca vencida o próxima a vencer solo si la solicitud sigue abierta', () => {
    const limite = new Date('2026-12-08T18:00:00Z');
    expect(estadoPlazo(limite, 8, ESTADO.EN_PROCESO, new Date('2026-12-08T19:00:00Z')).vencida).toBe(true);
    expect(estadoPlazo(limite, 8, ESTADO.CERRADA, new Date('2026-12-08T19:00:00Z')).vencida).toBe(false);
    expect(estadoPlazo(limite, 8, ESTADO.ASIGNADA, new Date('2026-12-08T17:00:00Z')).proximaAVencer).toBe(true);
  });
});

describe('Regla 4 — Reapertura solo autorizada y justificada', () => {
  it('el coordinador no puede reabrir', () => {
    expect(() =>
      validarTransicion({ actual: ESTADO.CERRADA, nuevo: ESTADO.EN_PROCESO, rol: COORDINADOR, comentario: 'Volvió a fallar' }),
    ).toThrow('Solo un administrador puede reabrir una solicitud cerrada');
  });
  it('el administrador debe justificarla', () => {
    expect(() => validarTransicion({ actual: ESTADO.CERRADA, nuevo: ESTADO.EN_PROCESO, rol: ADMIN })).toThrow(
      'La reapertura requiere una justificación',
    );
  });
  it('con justificación se marca como reapertura', () => {
    const t = validarTransicion({
      actual: ESTADO.CERRADA,
      nuevo: ESTADO.EN_PROCESO,
      rol: ADMIN,
      comentario: 'El cliente reporta la misma falla',
    });
    expect(t.reapertura).toBe(true);
  });
});

describe('Regla 5 — Asignación por especialidad, disponibilidad y carga', () => {
  const base = { activo: true, disponible: true, especialidades: [1, 4], especialidadRequerida: 4, cargaActual: 2, cargaMaxima: 5 };
  it('acepta a un técnico apto', () => {
    expect(() => validarTecnicoAsignable(base)).not.toThrow();
  });
  it('rechaza sin la especialidad requerida', () => {
    expect(() => validarTecnicoAsignable({ ...base, especialidadRequerida: 3 })).toThrow('especialidad requerida');
  });
  it('rechaza si alcanzó la carga máxima', () => {
    expect(() => validarTecnicoAsignable({ ...base, cargaActual: 5 })).toThrow('carga máxima');
  });
  it('rechaza si no está disponible', () => {
    expect(() => validarTecnicoAsignable({ ...base, disponible: false })).toThrow('no está disponible');
  });
});

describe('Regla 6 — Estado válido para asignar y reasignación justificada', () => {
  it('no se asigna una solicitud sin aprobar', () => {
    expect(() => validarEstadoAsignacion(ESTADO.REGISTRADA, false)).toThrow('debe estar aprobada');
  });
  it('no se asigna una solicitud cerrada', () => {
    expect(() => validarEstadoAsignacion(ESTADO.CERRADA, true, 'motivo suficiente')).toThrow();
  });
  it('la reasignación exige justificación', () => {
    expect(() => validarEstadoAsignacion(ESTADO.EN_PROCESO, true, 'corto')).toThrow('justificación');
    expect(() => validarEstadoAsignacion(ESTADO.EN_PROCESO, true, 'Técnico con licencia médica')).not.toThrow();
  });
});

describe('Identificación ecuatoriana', () => {
  it('valida la cédula con módulo 10', () => {
    expect(cedulaValida('0912345675')).toBe(true);
    expect(cedulaValida('0912345678')).toBe(false);
    expect(cedulaValida('9912345675')).toBe(false);
  });
  it('valida el RUC (13 dígitos terminados en 001)', () => {
    expect(rucValido('0991234567001')).toBe(true);
    expect(rucValido('0991234567000')).toBe(false);
  });
});
