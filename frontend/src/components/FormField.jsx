/**
 * Campo de formulario accesible: label asociado, mensaje de error con aria.
 * as: 'input' | 'select' | 'textarea'
 */
export default function FormField({ label, form, name, as = 'input', required, hint, className = '', children, ...rest }) {
  const props = form.field(name);
  const error = form.touched[name] && form.errors[name];
  const Tag = as;
  return (
    <div className={`field ${className} ${error ? 'field-error' : ''}`}>
      <label htmlFor={name}>
        {label} {required && <span className="req" aria-hidden="true">*</span>}
      </label>
      {as === 'input' && rest.type === 'checkbox' ? (
        <input {...props} {...rest} checked={!!form.values[name]} value={undefined} />
      ) : (
        <Tag {...props} {...rest} aria-required={required || undefined}>{children}</Tag>
      )}
      {hint && !error && <small className="hint">{hint}</small>}
      {error && <small id={`${name}-error`} className="error-text" role="alert">{error}</small>}
    </div>
  );
}
