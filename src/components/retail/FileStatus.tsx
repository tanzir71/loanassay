import type { CheckStatus } from './CheckRow';

/** Summary line for a file's checks: "Can we rely on this file?". Figma: "Summary status" 6670:3687. */
export function FileStatus({ title = 'Can we rely on this file?', pass, review, fail = 0 }: { title?: string; pass: number; review: number; fail?: number }) {
  const total = pass + review + fail;
  const tone: CheckStatus = fail ? 'fail' : review ? 'warn' : 'pass';
  const verdict = fail ? 'Do not use' : review ? 'Usable after review' : 'Usable';
  return (
    <div className={`la-filestatus la-filestatus--${tone}`}>
      <div><b>{title}</b><span>{total} checks · {pass} pass · {review} to review{fail ? ` · ${fail} fail` : ''}</span></div>
      <div className="la-filestatus__bar" aria-hidden="true">
        <span style={{ flex: pass }} className="is-pass" /><span style={{ flex: review }} className="is-warn" /><span style={{ flex: fail }} className="is-fail" />
      </div>
      <strong>{verdict}</strong>
    </div>
  );
}
