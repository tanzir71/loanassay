/** One line of what the bank reads, or what stays on the phone (R4). Figma: "Consent field" 6670:3732, Shared / Stays. */
export function ConsentField({ label, detail, shared = true }: { label: string; detail?: string; shared?: boolean }) {
  return (
    <div className={`la-consent ${shared ? 'is-shared' : 'is-stays'}`}>
      <i aria-hidden="true" />
      <div><b>{label}</b>{detail && <span>{detail}</span>}</div>
      <em>{shared ? 'Will send' : 'Stays on phone'}</em>
    </div>
  );
}
