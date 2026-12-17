/** One dot per month: on time or late. Used for "Salary arrived on time" and "Bills paid on time" (R6, B3). */
export function MonthDots({ label, months }: { label: string; months: boolean[] }) {
  const ok = months.filter(Boolean).length;
  return (
    <div className="la-dots">
      <div><span>{label}</span><b className={ok < months.length ? 'is-late' : ''}>{ok} of {months.length} months</b></div>
      <p aria-hidden="true">{months.map((m, i) => <i key={i} className={m ? '' : 'is-late'} />)}</p>
    </div>
  );
}
