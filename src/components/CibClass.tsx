export type CibCode = 'UC' | 'SMA' | 'SS' | 'DF' | 'BL';

const LABEL: Record<CibCode, string> = {
  UC: 'Unclassified', SMA: 'Special mention', SS: 'Substandard', DF: 'Doubtful', BL: 'Bad/loss',
};

/** Bangladesh Bank CIB classification chip. */
export function CibClass({ code, showLabel = false }: { code: CibCode; showLabel?: boolean }) {
  const k = code.toLowerCase();
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span className="la-cib" title={LABEL[code]} style={{ color: `var(--la-cib-${k})`, background: `var(--la-cib-${k}-bg)` }}>{code}</span>
      {showLabel && <span style={{ fontSize: 'var(--la-fs-small)', color: 'var(--la-muted)' }}>{LABEL[code]}</span>}
    </span>
  );
}
