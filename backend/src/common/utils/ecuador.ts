/** Validaciones de identificación ecuatoriana (mismas reglas que el frontend). */

/** Cédula: 10 dígitos, provincia 01-24 (o 30), tercer dígito < 6 y dígito verificador módulo 10. */
export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = parseInt(cedula.slice(0, 2), 10);
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
  if (parseInt(cedula[2], 10) >= 6) return false;
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const suma = coef.reduce((acc, c, i) => {
    const p = parseInt(cedula[i], 10) * c;
    return acc + (p > 9 ? p - 9 : p);
  }, 0);
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === parseInt(cedula[9], 10);
}

/** RUC: 13 dígitos terminados en 001 (persona natural, sociedad o entidad pública). */
export function rucValido(ruc: string): boolean {
  return /^\d{10}001$/.test(ruc) && parseInt(ruc.slice(0, 2), 10) >= 1 && parseInt(ruc.slice(0, 2), 10) <= 30;
}
