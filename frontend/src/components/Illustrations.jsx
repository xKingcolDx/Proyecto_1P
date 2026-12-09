// Ilustración vectorial pequeña para estados vacíos (SVG propio, sin descargas externas).
export function EmptyIllustration({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 200 150" aria-hidden="true">
      <ellipse cx="100" cy="132" rx="70" ry="8" fill="#e2e8f0" />
      <path d="M40 70h120l-14 52a8 8 0 0 1-8 6H62a8 8 0 0 1-8-6z" fill="#ccfbf1" />
      <path d="M40 70l20-34h80l20 34" fill="none" stroke="#5eead4" strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 70h36l6 14h36l6-14h36" fill="none" stroke="#2dd4bf" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="142" cy="46" r="18" fill="#ffffff" stroke="#0d9488" strokeWidth="5" />
      <path d="m155 59 14 14" stroke="#0d9488" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
