// Validadores reutilizables para useForm. Cada uno devuelve un mensaje o null.

export const required = (msg = 'Este campo es obligatorio') => (v) =>
  v === undefined || v === null || String(v).trim() === '' ? msg : null;

export const email = (msg = 'Correo electrónico no válido') => (v) =>
  !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : msg;

export const minLength = (n) => (v) =>
  !v || String(v).trim().length >= n ? null : `Debe tener al menos ${n} caracteres`;

export const maxLength = (n) => (v) =>
  !v || String(v).length <= n ? null : `Máximo ${n} caracteres`;

export const pattern = (re, msg) => (v) => (!v || re.test(v) ? null : msg);

export const phone = () => pattern(/^0\d{8,9}$/, 'Teléfono ecuatoriano: 9 o 10 dígitos, inicia con 0');

export const integerRange = (min, max) => (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? null : `Debe ser un entero entre ${min} y ${max}`;
};

export const strongPassword = () => (v) =>
  !v || (/[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v) && v.length >= 8)
    ? null
    : 'Mínimo 8 caracteres con mayúscula, minúscula, número y símbolo';

export const matches = (other, msg = 'Los valores no coinciden') => (v, all) => (v === all[other] ? null : msg);

/** Cédula ecuatoriana (algoritmo módulo 10). */
export const cedulaEc = () => (v) => {
  if (!v) return null;
  if (!/^\d{10}$/.test(v)) return 'La cédula debe tener 10 dígitos';
  const prov = Number(v.slice(0, 2));
  if (prov < 1 || (prov > 24 && prov !== 30)) return 'Código de provincia inválido';
  const d = v.split('').map(Number);
  const suma = d.slice(0, 9).reduce((acc, n, i) => {
    let x = i % 2 === 0 ? n * 2 : n;
    if (x > 9) x -= 9;
    return acc + x;
  }, 0);
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === d[9] ? null : 'Cédula inválida';
};

/** RUC ecuatoriano: 13 dígitos terminados en 001 (validación estructural). */
export const rucEc = () => (v) => {
  if (!v) return null;
  if (!/^\d{13}$/.test(v)) return 'El RUC debe tener 13 dígitos';
  if (!v.endsWith('001')) return 'El RUC debe terminar en 001';
  return null;
};
