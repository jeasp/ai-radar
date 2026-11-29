/** Logo glyph: a small scope with a rotating sweep (static under reduced motion). */
export function RadarMark() {
  return (
    <span aria-hidden className="relative block size-7 shrink-0 overflow-hidden rounded-full border border-line-strong bg-surface">
      <span className="radar-sweep absolute inset-0 rounded-full" />
      <svg viewBox="0 0 28 28" className="absolute inset-0 size-full text-accent">
        <g fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.45">
          <circle cx="14" cy="14" r="9" />
          <circle cx="14" cy="14" r="4.5" />
          <path d="M14 1v26M1 14h26" />
        </g>
        <circle cx="18.5" cy="9" r="1.4" fill="currentColor" />
        <circle cx="9" cy="17.5" r="1" fill="currentColor" opacity="0.7" />
      </svg>
    </span>
  );
}
