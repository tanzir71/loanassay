/** A rating on a stepped scale: ICRRS grade, CIB status, cash flow rating. */
export function RatingScale({ title, steps, active, valueLabel, color = 'var(--la-orange)' }: {
  title: string; steps: string[]; active: number; valueLabel: string; color?: string;
}) {
  const cols = `repeat(${steps.length}, 1fr)`;
  return (
    <div className="la-scale">
      <div className="la-scale__head"><span>{title}</span><span className="la-scale__value" style={{ color }}>{valueLabel}</span></div>
      <div className="la-scale__steps" style={{ gridTemplateColumns: cols }}>
        {steps.map((s, i) => <span key={s} style={i === active ? { background: color } : undefined} />)}
      </div>
      <div className="la-scale__labels" style={{ gridTemplateColumns: cols }}>
        {steps.map((s, i) => <span key={s} style={i === active ? { color: 'var(--la-ink)', fontWeight: 500 } : undefined}>{s}</span>)}
      </div>
    </div>
  );
}
