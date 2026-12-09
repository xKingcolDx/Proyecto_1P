import { useState } from 'react';

/**
 * Manejo de formularios con validación declarativa.
 * rules: { campo: [validador, ...] } donde validador(valor, valores) => mensaje | null
 */
export function useForm(initialValues, rules = {}) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validateField = (name, vals = values) => {
    for (const rule of rules[name] || []) {
      const msg = rule(vals[name], vals);
      if (msg) return msg;
    }
    return null;
  };

  const validateAll = () => {
    const next = {};
    Object.keys(rules).forEach((name) => {
      const msg = validateField(name);
      if (msg) next[name] = msg;
    });
    setErrors(next);
    setTouched(Object.fromEntries(Object.keys(rules).map((k) => [k, true])));
    return Object.keys(next).length === 0;
  };

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    const v = type === 'checkbox' ? checked : value;
    const next = { ...values, [name]: v };
    setValues(next);
    if (touched[name]) setErrors((er) => ({ ...er, [name]: validateField(name, next) }));
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors((er) => ({ ...er, [name]: validateField(name) }));
  };

  /** Envuelve el submit: valida, bloquea doble envío y captura errores del servidor. */
  const handleSubmit = (onValid, onError) => async (e) => {
    e?.preventDefault();
    if (!validateAll()) return;
    setSubmitting(true);
    try {
      await onValid(values);
    } catch (err) {
      // Errores de validación del backend por campo: { details: { campo: 'mensaje' } }
      if (err?.details && typeof err.details === 'object' && !Array.isArray(err.details)) {
        setErrors((er) => ({ ...er, ...err.details }));
      }
      if (onError) onError(err);
      else console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  /** Props listas para un <input>/<select>/<textarea>. */
  const field = (name) => ({
    id: name,
    name,
    value: values[name] ?? '',
    onChange: handleChange,
    onBlur: handleBlur,
    'aria-invalid': !!(touched[name] && errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  return { values, setValues, errors, touched, submitting, field, handleSubmit, reset: () => { setValues(initialValues); setErrors({}); setTouched({}); } };
}
