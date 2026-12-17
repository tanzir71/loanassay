/** The chosen Bengal Ledger CSV before it is sent (R4). Read in the browser; nothing leaves the phone until the applicant sends it. */
export function ExportFileCard({ name, size, rows, onReplace }: { name: string; size: string; rows: number; onReplace?: () => void }) {
  return (
    <div className="la-export">
      <span className="la-export__icon" aria-hidden="true">CSV</span>
      <div><b>{name}</b><small>{size} · {rows.toLocaleString('en-US')} rows</small></div>
      {onReplace && <button type="button" onClick={onReplace}>Replace</button>}
    </div>
  );
}
