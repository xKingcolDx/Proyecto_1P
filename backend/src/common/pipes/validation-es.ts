import { BadRequestException, ValidationError } from '@nestjs/common';

/**
 * Traduce los mensajes por defecto de class-validator al español.
 * Los mensajes personalizados ({ message }) se respetan tal cual.
 */
const TRADUCCIONES: Record<string, (campo: string, args: string[]) => string> = {
  isNotEmpty: (c) => `${c} es obligatorio`,
  isString: (c) => `${c} debe ser texto`,
  isInt: (c) => `${c} debe ser un número entero`,
  isBoolean: (c) => `${c} debe ser verdadero o falso`,
  isEmail: (c) => `${c} debe ser un correo válido`,
  isEnum: (c) => `${c} tiene un valor no permitido`,
  isArray: (c) => `${c} debe ser una lista`,
  arrayMinSize: (c, [n]) => `${c} debe tener al menos ${n} elemento(s)`,
  minLength: (c, [n]) => `${c} debe tener al menos ${n} caracteres`,
  maxLength: (c, [n]) => `${c} no puede superar ${n} caracteres`,
  min: (c, [n]) => `${c} debe ser mayor o igual a ${n}`,
  max: (c, [n]) => `${c} debe ser menor o igual a ${n}`,
  isDate: (c) => `${c} debe ser una fecha válida`,
};

function aplanar(errors: ValidationError[], prefijo = ''): string[] {
  return errors.flatMap((e) => {
    const campo = prefijo + e.property;
    const propios = Object.entries(e.constraints ?? {}).map(([regla, msg]) => {
      const t = TRADUCCIONES[regla];
      // class-validator antepone el nombre del campo a sus mensajes por defecto
      if (!t || !msg.startsWith(e.property)) return msg;
      return t(campo, msg.match(/\d+/g) ?? []);
    });
    return [...propios, ...aplanar(e.children ?? [], `${campo}.`)];
  });
}

export const validationExceptionFactory = (errors: ValidationError[]) =>
  new BadRequestException(aplanar(errors));
