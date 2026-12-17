/* Small inline visuals used in KPI tiles and tables. Flat SVG, no gradients or shadows. */

export function Ring({ pct, color = 'var(--la-teal)', size = 28, stroke = 4 }: { pct: number; color?: string; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--la-track)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${(c * pct) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

export function SparkBars({ values, color = 'var(--la-navy)', width = 60, height = 24 }: { values: number[]; color?: string; width?: number; height?: number }) {
  const max = Math.max(...values);
  const w = width / values.length;
  return (
    <svg width={width} height={height} aria-hidden="true">
      {values.map((v, i) => (
        <rect key={i} x={i * w + 0.5} y={height - (v / max) * height} width={w - 1.5} height={(v / max) * height} rx={0.5} fill={color} />
      ))}
    </svg>
  );
}

/** Stacked severity bar: critical, high, medium. */
export function SeverityBar({ parts, width = 60 }: { parts: { n: number; color: string }[]; width?: number }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  return (
    <span style={{ display: 'inline-flex', gap: 2, width }}>
      {parts.map((p, i) => <span key={i} style={{ flex: p.n / total, height: 8, borderRadius: 1, background: p.color }} />)}
    </span>
  );
}

/** Bullet: value against a target marker, e.g. median review time against an SLA. */
export function Bullet({ value, target, max, width = 64 }: { value: number; target: number; max: number; width?: number }) {
  return (
    <svg width={width} height={14} aria-hidden="true">
      <rect y={4} width={width} height={6} rx={3} fill="var(--la-track)" />
      <rect y={4} width={(value / max) * width} height={6} rx={3} fill="var(--la-navy)" />
      <rect x={(target / max) * width - 1} y={0} width={2} height={14} fill="var(--la-ink)" />
    </svg>
  );
}

/** One square per case below the CIB rule, coloured by class. */
export function ClassSquares({ colors }: { colors: string[] }) {
  return (
    <span style={{ display: 'inline-flex', gap: 3 }}>
      {colors.map((c, i) => <span key={i} style={{ width: 7, height: 7, borderRadius: 1, background: c }} />)}
    </span>
  );
}
