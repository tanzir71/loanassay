export type MapStatus = 'mapped' | 'pick' | 'skip';

const STATUS: Record<MapStatus, { label: string; tone: string }> = {
  mapped: { label: 'Mapped', tone: 'green' },
  pick: { label: 'Pick a field', tone: 'amber' },
  skip: { label: 'Not used', tone: 'neutral' },
};

/** One row of the mapping table, shared by bulk upload (M1) and LOS/CRM sync (S2). */
export function FieldMappingRow({ source, field, sample, match, status, options = [], onChange }: {
  source: string; field: string | null; sample: string; match: number; status: MapStatus;
  options?: string[]; onChange?: (field: string | null) => void;
}) {
  const color = match >= 85 ? 'var(--la-green)' : match >= 65 ? 'var(--la-amber)' : 'var(--la-orange)';
  const s = STATUS[status];
  return (
    <div className={`la-map ${status === 'pick' ? 'la-map--pick' : ''}`}>
      <span className="la-map__col">{source}</span>
      <span style={{ color: 'var(--la-faint)' }}>→</span>
      <select className="la-map__field" value={field ?? ''} onChange={(event) => onChange?.(event.target.value || null)}
        disabled={!onChange} aria-label={`LoanAssay field for ${source}`}>
        <option value="">—</option>
        {field && !options.includes(field) && <option value={field}>{field}</option>}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <span className="la-map__sample">{sample}</span>
      <span className="la-map__match">
        <span className="la-track">{match > 0 && <span style={{ width: `${match}%`, background: color }} />}</span>
        {match > 0 ? match : '—'}
      </span>
      <span className={`la-tag la-tag--${s.tone}`}>{s.label}</span>
    </div>
  );
}
