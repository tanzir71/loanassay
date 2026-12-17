import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Button, type Access } from '../components';
export {
  Button,
  Tag,
  Ring,
  CaseTabs,
  CibClass,
  RiskGrade,
  RatingScale,
  SparkBars,
  SeverityBar,
  ClassSquares,
  Bullet,
  KpiCell,
} from '../components';

export type Role = { base: string; limit: number; permissions: Record<string, Access> };
export type Staff = {
  id: string;
  name: string;
  role: string;
  email: string;
  mobile?: string;
  branch: string;
  method: string;
  state: string;
  last: number;
};
export type Info = { bank: string; location: string; initialized: boolean; sso: boolean; origin: string };
export type Session = { me: Staff & Role; steps: string[]; sample: boolean; shadow: boolean };
export type Workspace = Session & {
  info: Info;
  refresh: () => void;
  notify: (s: string) => void;
  route: string[];
  allowed: (key: string) => boolean;
};
export const Context = createContext<Workspace>(null!);
export const useBank = () => useContext(Context);
export const go = (path: string) => {
  location.hash = path;
};
export const money = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const when = (n: number) =>
  n ? new Date(n * 1000).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const download = (name: string, content: string, type = 'text/csv') => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
export function csv(name: string, rows: (string | number)[][]) {
  const text = rows
    .map((row) =>
      row
        .map((cell) => {
          let v = String(cell);
          if (/^[\s]*[=+@-]/.test(v)) v = "'" + v;
          return '"' + v.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
  download(name, '\uFEFF' + text);
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch('/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'X-LoanAssay': '1',
      ...(!form && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (!r.ok) {
    if (r.status === 401 && path !== 'login') window.dispatchEvent(new Event('signedout'));
    const error = await r.json().catch(() => ({}));
    throw new Error(error.detail || 'The server could not complete the request.');
  }
  return r.json();
}
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [token, change] = useState(0);
  const { notify } = useBank();
  useEffect(() => {
    let active = true;
    api<T>(path)
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) notify(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, token]);
  return [data, () => change((n) => n + 1)] as const;
}
export function Header({
  title,
  path,
  children,
  status,
}: {
  title: string;
  path: string;
  children?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <header className="toolbar">
      <div>
        <div className="muted">{path}</div>
        <div className="row">
          <h1>{title}</h1>
          {status}
        </div>
      </div>
      <div className="row wrap">{children}</div>
    </header>
  );
}
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [close]);
  return (
    <div
      className={'veil ' + (drawer ? 'drawer' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-modal aria-label={title} className="panel stack">
        <div className="spread">
          <h2>{title}</h2>
          <Button variant="ghost" onClick={close}>
            Esc ×
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  );
}
export function Form({
  children,
  submit,
}: {
  children: ReactNode;
  submit: (form: HTMLFormElement) => Promise<void>;
}) {
  const [pending, busy] = useState(false),
    [error, setError] = useState('');
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending) return;
        busy(true);
        setError('');
        try {
          await submit(e.currentTarget);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          busy(false);
        }
      }}
    >
      <fieldset disabled={pending} className="stack">
        {children}
      </fieldset>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {pending && <small>Working…</small>}
    </form>
  );
}
export const tones: Record<string, string> = {
  Admin: 'navy',
  Maker: 'teal',
  Checker: 'green',
  'Branch uploader': 'amber',
  Auditor: 'muted',
};
export const colour = (base: string) => 'var(--la-' + (tones[base] || 'navy') + ')';
