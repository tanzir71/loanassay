export type CaseTabItem = { id: string; label: string; count?: number; flag?: boolean };

/** Underline tabs with a count pill. Used for queue views and inside a case. */
export function CaseTabs({ items, value, onChange }: { items: CaseTabItem[]; value: string; onChange?: (id: string) => void }) {
  return (
    <div className="la-tabs" role="tablist" onKeyDown={(event) => {
      const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      const index = tabs.indexOf(event.target as HTMLButtonElement);
      const next = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (next === undefined || index < 0) return;
      event.preventDefault();
      tabs[next].focus();
      onChange?.(items[next].id);
    }}>
      {items.map((t) => (
        <button type="button" key={t.id} role="tab" className="la-tab" aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange?.(t.id)}>
          {t.flag && <span className="la-tab__flag" aria-label="has flags" />}
          {t.label}
          {t.count !== undefined && <span className="la-tab__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
