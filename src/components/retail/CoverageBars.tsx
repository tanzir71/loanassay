/** Months covered by the file, one bar per month, height = share of days with SMS. Used on R4 and B2. */
export function CoverageBars({ months, low = 0.6, dark = false }: { months: { label: string; share: number }[]; low?: number; dark?: boolean }) {
  return (
    <div className={`la-coverage ${dark ? 'is-dark' : ''}`} role="img" aria-label={`${months.length} months covered`}>
      {months.map((m) => <span key={m.label} title={`${m.label}: ${Math.round(m.share * 100)}% of days`} className={m.share < low ? 'is-low' : ''} style={{ height: `${Math.max(12, m.share * 100)}%` }} />)}
    </div>
  );
}
