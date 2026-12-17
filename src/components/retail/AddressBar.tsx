/** Browser address bar that marks a phone screen as the web app the bank sent. Figma: "Browser address bar" 6681:3679. */
export function AddressBar({ host = 'apply.demobank.example', label = 'Web app' }: { host?: string; label?: string }) {
  return (
    <div className="la-addr">
      <i aria-hidden="true" />
      <code>{host}</code>
      <span>{label}</span>
    </div>
  );
}
