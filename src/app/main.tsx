import { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import '../tokens.css';
import '../components/components.css';
import './workspace.css';
import mark from './assets/logo.svg';
import done from './assets/done.svg';
import { api, go, Button, Form, Field, Context, type Info, type Session } from './ui';
import { Team } from './Team';

const Brand = () => (
  <span className="brand">
    <img alt="" src={mark} />
    LoanAssay
  </span>
);

function Login({ info, success }: { info: Info; success: () => void }) {
  const [challenge, set] = useState<{ seed?: string; qr?: string }>();
  const [code, ask] = useState(false);
  return (
    <div className="signin">
      <aside>
        <Brand />
        <div className="papers">
          {['Authenticity 34', 'Bank pull 97'].map((label) => (
            <div key={label}>
              {Array.from({ length: 14 }, (_, i) => (
                <i key={i} />
              ))}
              <code>{label}</code>
            </div>
          ))}
        </div>
        <section>
          <h1>Every SME file, checked before it reaches credit.</h1>
          <p>Open source. Runs inside your data centre. Nothing leaves your network.</p>
          <code>LoanAssay · Apache 2.0</code>
        </section>
      </aside>
      <main className="stack">
        <code>🟩 On-prem · {info.location}</code>
        <h1>Sign in to {info.bank}</h1>
        <span className="muted">SME Division · LoanAssay</span>
        {!info.initialized ? (
          <div className="panel">
            An operator needs to initialize this workspace. Run <code>python -m server.init</code> on the
            server.
          </div>
        ) : (
          <>
            <Button variant="primary" disabled={!info.sso} onClick={() => location.assign('/api/sso')}>
              Continue with bank SSO
            </Button>
            <small>
              {info.sso
                ? 'SAML 2.0 · Sign in with your directory account'
                : 'SAML 2.0 · Bank SSO has not been configured'}
            </small>
            <small className="divider">or with a staff account</small>
            <Form
              submit={async (form) => {
                const result = await api<{ ok?: boolean; seed?: string; qr?: string }>(
                  'login',
                  Object.fromEntries(new FormData(form)),
                );
                if (result.ok) success();
                else {
                  set(result);
                  ask(true);
                }
              }}
            >
              <Field label="Staff ID or work email">
                <input name="login" autoComplete="username" required readOnly={!!challenge} />
              </Field>
              <Field label="Password">
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  readOnly={!!challenge}
                />
              </Field>
              {challenge?.seed && (
                <>
                  <b>Set up your authenticator</b>
                  <img
                    width="160"
                    src={'data:image/png;base64,' + challenge.qr}
                    alt="Scan with your authenticator"
                  />
                  <code>{challenge.seed}</code>
                  <Field label="New password · at least 12 characters">
                    <input
                      type="password"
                      name="replacement"
                      autoComplete="new-password"
                      minLength={12}
                      required
                    />
                  </Field>
                </>
              )}
              {!challenge && (
                <label>
                  <input type="checkbox" checked={code} onChange={(e) => ask(e.target.checked)} /> Ask for a
                  code from my authenticator app
                </label>
              )}
              {code && (
                <Field label="Authenticator code">
                  <input
                    autoFocus
                    name="code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    required
                  />
                </Field>
              )}
              <Button className="dark">Sign in</Button>
              {challenge && (
                <Button
                  type="button"
                  onClick={() => {
                    set(undefined);
                    ask(false);
                  }}
                >
                  Start over
                </Button>
              )}
            </Form>
            <small>
              Forgot your password? Ask your admin. Five failed tries lock the account for 15 minutes.
            </small>
          </>
        )}
      </main>
    </div>
  );
}

function App() {
  const [info, configure] = useState<Info>(),
    [session, sign] = useState<Session>(),
    [loading, wait] = useState(true);
  const [path, navigate] = useState(location.hash.slice(1)),
    [message, notify] = useState('');
  const [menu, toggle] = useState(false);
  const refresh = useCallback(
    () =>
      api<Session>('me')
        .then(sign)
        .catch((e) => {
          if (e.message !== 'Please sign in') notify(e.message);
        })
        .finally(() => wait(false)),
    [],
  );
  useEffect(() => {
    const change = () => {
      navigate(location.hash.slice(1));
      toggle(false);
      window.scrollTo(0, 0);
    };
    const clear = () => sign(undefined);
    const error = (e: PromiseRejectionEvent) => {
      notify(e.reason.message);
      e.preventDefault();
    };
    window.addEventListener('hashchange', change);
    window.addEventListener('signedout', clear);
    window.addEventListener('unhandledrejection', error);
    api<Info>('info').then(configure);
    refresh();
    return () => {
      window.removeEventListener('hashchange', change);
      window.removeEventListener('signedout', clear);
      window.removeEventListener('unhandledrejection', error);
    };
  }, [refresh]);
  useEffect(() => {
    const id = setTimeout(() => notify(''), 6500);
    return () => clearTimeout(id);
  }, [message]);
  if (!info || loading) return <div className="panel">{message || 'Opening LoanAssay…'}</div>;
  if (!session) return <Login info={info} success={refresh} />;
  const { me, steps } = session,
    allowed = (k: string) => ['full', 'scoped'].includes(me.permissions[k]);
  const route = (path || 'team').split('/');
  const nav = (key: string, label: string, count?: number) => (
    <button className={route[0] === key ? 'active' : ''} onClick={() => go(key)}>
      {label}
      {steps.includes(key) ? <img src={done} alt="Completed" /> : <span>{count}</span>}
    </button>
  );
  return (
    <Context.Provider value={{ ...session, info, route, refresh, notify, allowed }}>
      <header className="topbar">
        <Button className="hamburger" onClick={() => toggle(!menu)}>
          ☰
        </Button>
        <Brand />
        <span className="tenant">{info.bank} · SME Division</span>
        <div className="grow" />
        <code>On-prem · {info.location}</code>
        <details className="account">
          <summary>
            <b>
              {me.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)}
            </b>{' '}
            {me.name} · {me.role}
          </summary>
          <div className="panel stack">
            <span>
              {me.id} · {me.role}
            </span>
            <span>Branches · {me.branch}</span>
            <Button
              onClick={async () => {
                await api('logout', {});
                go('');
                sign(undefined);
              }}
            >
              Sign out
            </Button>
          </div>
        </details>
      </header>
      <nav className={'rail ' + (menu ? 'open' : '')}>
        {allowed('manage') && (
          <>
            <h4>Setup</h4>
            {nav('team', 'Team & roles')}
            {nav('roles', 'Roles and permissions')}
          </>
        )}
      </nav>
      <main className="work" key={route.join('/')}>
        {allowed('manage') ? (
          <Team />
        ) : (
          <div className="panel">
            Signed in as {me.role} · {me.id}
          </div>
        )}
      </main>
      {message && (
        <button role="status" className="toast" onClick={() => notify('')}>
          {message} ×
        </button>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
