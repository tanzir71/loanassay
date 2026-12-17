/** One file check on the bank side (B2) and on the landing. Figma: "Check row" 6670:3670, variants Pass / Warn / Fail. */
export type CheckStatus = 'pass' | 'warn' | 'fail';
const LABEL: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Review', fail: 'Fail' };

export function CheckRow({ title, detail, status = 'pass', label }: { title: string; detail?: string; status?: CheckStatus; label?: string }) {
  return (
    <div className={`la-check la-check--${status}`}>
      <i aria-hidden="true" />
      <div><b>{title}</b>{detail && <span>{detail}</span>}</div>
      <em>{label ?? LABEL[status]}</em>
    </div>
  );
}
