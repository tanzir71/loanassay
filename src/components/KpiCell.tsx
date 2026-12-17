import type { ReactNode } from 'react';

/** KPI tile. Each tile carries its own visual so a row of six never looks the same twice. */
export function KpiCell({ label, value, delta, viz }: { label: string; value: ReactNode; delta?: ReactNode; viz?: ReactNode }) {
  return (
    <div className="la-kpi">
      <div className="la-kpi__label">{label}</div>
      <div className="la-kpi__value">{value}</div>
      <div className="la-kpi__viz">{viz}</div>
      {delta && <div className="la-kpi__delta">{delta}</div>}
    </div>
  );
}
