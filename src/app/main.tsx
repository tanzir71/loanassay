import { Retail } from './Retail';
import { Apply } from './Apply';
import { Voice } from './Voice';
import { Training } from './Training';
import { Documents } from './Documents';
import { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../tokens.css';
import '../components/components.css';
import './workspace.css';
import mark from './assets/logo.svg';
import done from './assets/done.svg';
import { api, go, Button, Form, Field, Context, type Info, type Session } from './ui';
import { Queue, Customize } from './Queue';
import { Overview } from './Overview';
import { NewCase, Tray, Drop, Applicant } from './Intake';
import { useBank, useLoad } from './ui';
import { DeskContext, review, flagged, type Queue as Rows, type Upload } from './model';
import upload from './assets/upload.svg';
import './desk.css';
import { Case, Audit } from './Case';
import { Connector, Sync } from './Sync';
import { Setup } from './Setup';
import { Bulk } from './Bulk';
import { Team } from './Team';
import { ModulesScreen } from './Modules';
import { Manual } from './Manual';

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
          <p>Open source. Documents are read and stored on this server.</p>
          <code>LoanAssay · Apache 2.0</code>
        </section>
      </aside>
      <main className="stack">
        <code>
          <i className="dot" style={{ background: 'var(--green)' }} /> On-prem · {info.location}
        </code>
        <h1>Sign in to {info.bank}</h1>
        <span className="muted">SME Division · LoanAssay</span>
        {!info.initialized ? (
          <div className="panel">
            Ask your operator to initialize the workspace with two administrators. For a training
            installation, run <code>python -m server.init --sample</code> on the server.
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
    const focused = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', focused);
    refresh();
    return () => {
      document.removeEventListener('visibilitychange', focused);
      window.removeEventListener('hashchange', change);
      window.removeEventListener('signedout', clear);
      window.removeEventListener('unhandledrejection', error);
    };
  }, [refresh]);
  useEffect(() => {
    const id = setTimeout(() => notify(''), 6500);
    return () => clearTimeout(id);
  }, [message]);
  if (/^(apply|track)\//.test(path))
    return <Apply key={path} mode={path.split('/')[0]} token={path.split('/')[1]} />;
  if (!info || loading) return <div className="panel">{message || 'Opening LoanAssay…'}</div>;
  if (path.startsWith('submit/')) return <Applicant bank={info.bank} token={path.split('/')[1]} />;
  if (!session) return <Login info={info} success={refresh} />;
  const { me } = session,
    allowed = (k: string) => ['full', 'scoped'].includes(me.permissions[k]);
  const initial =
    session.modules?.voice && (allowed('voice_write') || allowed('voice_approve'))
      ? 'voice'
      : session.modules?.training && (allowed('train_author') || allowed('train_approve'))
        ? 'training/manage'
        : allowed('manage')
          ? 'overview'
          : allowed('see') || allowed('start')
            ? 'cases'
            : session.modules?.training
              ? 'training'
              : 'overview';
  const route = (path || initial).split('/');
  return (
    <Context.Provider value={{ ...session, info, route, refresh, notify, allowed }}>
      <Desk logout={() => sign(undefined)} />
      {message && (
        <button role="status" className="toast" onClick={() => notify('')}>
          {message} ×
        </button>
      )}
    </Context.Provider>
  );
}
const empty: Upload = { documents: [], sheets: {}, matches: [] };
function Desk({ logout }: { logout: () => void }) {
  const { route, me, allowed, notify, info, steps, modules } = useBank();
  const [page, ref] = route,
    [menu, toggle] = useState(false),
    [search, query] = useState(''),
    [term, setTerm] = useState(''),
    [layout, customize] = useState(false);
  const [data, reload] = useLoad<Rows>('cases' + (term ? '?q=' + encodeURIComponent(term) : ''));
  const [batch, set] = useState<Upload>(empty),
    [pendingFile, busy] = useState(''),
    [show, tray] = useState(false),
    [source, fileName] = useState('');
  const [dragged, drag] = useState(0),
    [active, over] = useState('new');
  const picker = useRef<HTMLInputElement>(null),
    target = useRef(''),
    searchBox = useRef<HTMLInputElement>(null);
  const defaultTarget =
    page === 'case' ? 'attach/' + ref : ['new', 'bulk', 'attach'].includes(page) ? route.join('/') : 'new';
  const pick = (to = defaultTarget) => {
    target.current = to;
    picker.current?.click();
  };
  const clear = () => {
    set(empty);
    fileName('');
    tray(false);
  };
  const intake = async (files: File[], to = defaultTarget) => {
    if (!files.length || pendingFile) return;
    const all = [...batch.documents],
      matches = [...batch.matches];
    let sheets = batch.sheets;
    let errors: string[] = [];
    const bulk = files.some((f) => /\.(csv|xlsx)$/i.test(f.name));
    const path = bulk ? 'bulk' : to === 'attach' && page === 'case' ? 'attach/' + ref : to;
    if (['new', 'attach', 'bulk'].includes(page) || path === 'bulk') go(path);
    tray(true);
    try {
      for (const file of files) {
        busy(file.name);
        const body = new FormData();
        body.set('file', file);
        try {
          const r = await api<Upload>('upload', body);
          if (Object.keys(r.sheets).length) {
            sheets = r.sheets;
            fileName(file.name);
          }
          for (const d of r.documents) {
            if (!all.some((o) => o.sha === d.sha)) all.push(d);
            else errors.push('Duplicate skipped · ' + d.file);
          }
          for (const m of r.matches) if (!matches.some((o) => o.ref === m.ref)) matches.push(m);
          set({ documents: all.slice(), matches: matches.slice(), sheets });
        } catch (e) {
          errors.push(file.name + ' · ' + (e as Error).message);
        }
      }
      if (errors.length) notify(errors.join(' / '));
      if (all.length || Object.keys(sheets).length) {
        go(path);
        if (path !== 'new' || !matches.length) tray(false);
      } else tray(false);
    } finally {
      busy('');
    }
  };
  useEffect(() => {
    toggle(false);
    reload();
    if (page !== 'cases' && page !== 'review' && page !== 'flagged') {
      query('');
      setTerm('');
    }
  }, [route.join('/')]);
  useEffect(() => {
    const id = setTimeout(() => setTerm(search.trim()), 240);
    return () => clearTimeout(id);
  }, [search]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchBox.current?.focus();
      }
    };
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (
        !['documents', 'training', 'manual', 'voice', 'intake_kinds', 'voice_guides'].includes(page) &&
        !dragged &&
        allowed('start')
      ) {
        over(defaultTarget.split('/')[0]);
        drag(e.dataTransfer.items.length || 1);
      }
    };
    const leave = (e: DragEvent) => {
      if (
        !e.relatedTarget &&
        (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)
      )
        drag(0);
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      if (['documents', 'training', 'manual', 'voice', 'intake_kinds', 'voice_guides'].includes(page)) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      drag(0);
      if (allowed('start'))
        intake(
          [...e.dataTransfer.files],
          dragged && !(active === 'attach' && page === 'attach') ? active : defaultTarget,
        );
    };
    window.addEventListener('keydown', shortcut);
    window.addEventListener('dragover', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('keydown', shortcut);
      window.removeEventListener('dragover', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  });
  if (!data) return <div className="panel">Opening workspace…</div>;
  const loanAccess = allowed('see') || allowed('start'),
    rows = data.items;
  const current = ['new', 'case', 'attach', 'bulk'].includes(page) ? 'cases' : page;

  const nav = (key: string, label: string, count?: number) => (
    <button className={current === key ? 'active' : ''} onClick={() => go(key)}>
      {label}
      {steps.includes(key) ? <img src={done} alt="Completed" /> : <span>{count}</span>}
    </button>
  );
  return (
    <DeskContext.Provider
      value={{
        ...data,
        ...batch,
        source,
        reload,
        intake,
        pendingFile,
        pick,
        clear,
        change: (documents) => set({ ...batch, documents }),
        search,
        query,
        customize: () => customize(true),
      }}
    >
      <header className="topbar">
        <Button className="hamburger" onClick={() => toggle(!menu)}>
          ☰
        </Button>
        <Brand />
        <span className="tenant">{info.bank} · SME Division</span>
        {loanAccess && (
          <input
            className="grow"
            ref={searchBox}
            value={search}
            aria-label="Search cases"
            onChange={(e) => {
              query(e.target.value);
              if (!['cases', 'review', 'flagged'].includes(page)) go('cases');
            }}
            placeholder="Search cases, CIF, TIN, NID ...   Ctrl K"
          />
        )}
        <div className="spacer" />
        <input
          ref={picker}
          hidden
          multiple
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.zip,.csv,.xlsx"
          onChange={(e) => {
            intake([...(e.target.files || [])], target.current || defaultTarget);
            e.target.value = '';
          }}
        />
        {allowed('start') && (
          <button className="row top-action" onClick={() => pick()}>
            <img src={upload} alt="" />
            Upload <span className="wide-label">or drop files anywhere</span>
          </button>
        )}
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
                logout();
              }}
            >
              Sign out
            </Button>
          </div>
        </details>
      </header>
      <nav className={'rail ' + (menu ? 'open' : '')}>
        <h4>Work</h4>
        {nav('overview', 'Overview')}
        {loanAccess && (
          <>
            {nav('cases', 'Cases', rows.length)}
            {nav('retail', 'Retail loans')}
            {nav('review', 'Review queue', rows.filter(review).length)}
            {allowed('see') && nav('flagged', 'Flagged', rows.filter(flagged).length)}
            {allowed('start') && nav('bulk', 'Bulk upload')}
            {allowed('start') && allowed('export') && nav('manual', 'Manual sync')}
          </>
        )}
        {modules?.intake && allowed('intake') && nav('documents', 'Document intake')}
        {modules?.training && nav('training', 'My training')}
        {modules?.voice &&
          (allowed('voice_write') || allowed('voice_approve')) &&
          nav('voice', 'Brand voice')}
        {(allowed('connect') || allowed('audit')) && <h4>Monitor</h4>}
        {(allowed('connect') || allowed('audit')) && nav('sync', 'Sync', data.pending)}
        {allowed('audit') && nav('audit', 'Audit log')}
        {allowed('manage') && (
          <>
            <h4>Setup</h4>
            {nav('connector', 'Connectors')}
            {nav('products', 'Products & checklists')}
            {nav('rules', 'Scorecards & rules')}
            {nav('verify', 'Verification & models')}

            {nav('team', 'Team & roles')}
            {nav('roles', 'Roles and permissions')}
          </>
        )}
        {allowed('policy') && nav('modules', 'Modules')}
        {allowed('policy') && nav('retail_rules', 'Retail rules')}
        {modules?.intake && allowed('policy') && nav('intake_kinds', 'Document kinds')}
        {modules?.voice && allowed('policy') && nav('voice_guides', 'Style guides')}
      </nav>
      <main className="work" key={route.join('/')}>
        {page === 'retail' && loanAccess ? (
          <Retail />
        ) : page === 'training' && modules?.training ? (
          <Training />
        ) : page === 'voice' && modules?.voice && (allowed('voice_write') || allowed('voice_approve')) ? (
          <Voice />
        ) : page === 'documents' && modules?.intake && allowed('intake') ? (
          <Documents />
        ) : (page === 'modules' ||
            page === 'retail_rules' ||
            (page === 'voice_guides' && modules?.voice) ||
            (page === 'intake_kinds' && modules?.intake)) &&
          allowed('policy') ? (
          <ModulesScreen />
        ) : page === 'manual' && allowed('start') && allowed('export') ? (
          <Manual />
        ) : page === 'connector' && allowed('connect') ? (
          <Connector />
        ) : page === 'sync' && (allowed('audit') || allowed('connect')) ? (
          <Sync />
        ) : ['verify', 'products', 'rules'].includes(page) && allowed('policy') ? (
          <Setup />
        ) : page === 'bulk' && allowed('start') ? (
          <Bulk />
        ) : page === 'case' && loanAccess ? (
          <Case />
        ) : page === 'audit' && allowed('audit') ? (
          <Audit />
        ) : page === 'overview' ? (
          <Overview />
        ) : allowed('manage') && ['team', 'roles'].includes(page) ? (
          <Team />
        ) : allowed('start') && ['new', 'attach'].includes(page) ? (
          <NewCase />
        ) : loanAccess ? (
          <Queue />
        ) : (
          <Overview />
        )}
      </main>
      {layout && <Customize close={() => customize(false)} />}
      {!!dragged && <Drop active={active} over={over} close={() => drag(0)} count={dragged} />}
      {show && <Tray hide={() => tray(false)} />}
    </DeskContext.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
