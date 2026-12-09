export default function Pagination({ page, totalPages, total, onChange }) {
  if (!totalPages || totalPages <= 1) return total ? <p className="muted small">{total} registro(s)</p> : null;
  return (
    <nav className="pagination" aria-label="Paginación">
      <span className="muted small">{total} registro(s) · Página {page} de {totalPages}</span>
      <div className="pagination-btns">
        <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Anterior</button>
        <button type="button" className="btn btn-outline btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Siguiente ›</button>
      </div>
    </nav>
  );
}
