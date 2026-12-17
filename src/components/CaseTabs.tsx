export type CaseTabItem = { id: string; label: string; count?: number; flag?: boolean };

/** Underline tabs with a count pill. Used for queue views and inside a case. */
export function CaseTabs({ items, value, onChange }: { items: CaseTabItem[]; value: string; onChange?: (id: string) => void }) {
  return (
    <div className="la-tabs" role="tablist">
      {items.map((t) => (
        <button key={t.id} role="tab" className="la-tab" aria-selected={t.id === value} onClick={() => onChange?.(t.id)}>
          {t.flag && <span className="la-tab__flag" aria-label="has flags" />}
          {t.label}
          {t.count !== undefined && <span className="la-tab__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
