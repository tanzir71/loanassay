import { Manual } from '../app/Manual';
import { Retail } from '../app/Retail';
import { Apply } from '../app/Apply';
import { Training } from '../app/Training';
import { Voice } from '../app/Voice';
import { Documents } from '../app/Documents';
import { useEffect, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../tokens.css';
import '../components/components.css';
import '../app/workspace.css';
import '../app/desk.css';
import mark from '../app/assets/logo.svg';
import { Context, go, type Workspace } from '../app/ui';
import { DeskContext, review, flagged } from '../app/model';
import { Queue, Customize } from '../app/Queue';
import { Case, Audit } from '../app/Case';
import { Sync } from '../app/Sync';
import { NewCase } from '../app/Intake';
import { Bulk } from '../app/Bulk';
import { demoLabels } from '../landing/demoLabels';
import { maker, checker, now } from './portfolio';
import { store, clear, reset, loadSample, limit, queue, type Role } from './transport';
import './demo.css';

const params = new URLSearchParams(location.search);
const back = new URL('../', location.href);
for (const key of ['market', 'lang']) {
  const value = params.get(key);
  if (value && /^[a-z]{2,3}$/i.test(value)) back.searchParams.set(key, value);
}
const language = back.searchParams.get('lang') || 'en';
const [, fictional, resetLabel, backLabel, notice, openLabel] = demoLabels(language);
const samples: Record<string, string> = {
  'document-intake': 'documents/invoices',
  'policy-training': 'training/take/course',
  'brand-voice': 'voice/post',
  retail: 'retail',
  manual: 'manual',
  applicant: 'apply/sample',
};
const current = () => location.hash.slice(1) || samples[params.get('sample') || ''] || 'cases';
const lists = ['cases', 'review', 'flagged'];
function Demo() {
  const [path, navigate] = useState(current);
  const [search, query] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const [menu, toggle] = useState(false);
  const [layout, customize] = useState(false);
  const [message, notify] = useState('');
  const [, reload] = useReducer((n) => n + 1, 0);
  const [generation, restart] = useReducer((n) => n + 1, 0);
  const route = path.split('/'),
    [page, ref, tab] = route;
  const { role } = store;
  const isMaker = role === 'Maker';
  const data = queue(search);
  const active = store.cases.find((c) => c.ref === ref);
  const rows = data.items;

  useEffect(() => {
    const changed = () => {
      const next = current();
      const section = next.split('/')[0];
      if (!lists.includes(section)) query('');
      if (!['new', 'attach', 'bulk'].includes(section)) clear();
      navigate(next);
      toggle(false);
      customize(false);
      window.scrollTo(0, 0);
    };
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        box.current?.focus();
      }
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (e.type === 'drop') notify('Only sample files are available in this demo.');
    };
    const error = (e: PromiseRejectionEvent) => {
      e.preventDefault();
      notify(e.reason?.message || 'Unable to save this change.');
    };
    window.addEventListener('hashchange', changed);
    window.addEventListener('keydown', shortcut);
    window.addEventListener('dragover', drop);
    window.addEventListener('drop', drop);
    window.addEventListener('unhandledrejection', error);
    return () => {
      window.removeEventListener('hashchange', changed);
      window.removeEventListener('keydown', shortcut);
      window.removeEventListener('dragover', drop);
      window.removeEventListener('drop', drop);
      window.removeEventListener('unhandledrejection', error);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => notify(''), 3000);
    return () => clearTimeout(id);
  }, [message]);

  const changeRole = (next: Role, target?: string) => {
    store.role = next;
    toggle(false);
    customize(false);
    if (target) go(target);
    else if (['bulk', 'new', 'attach'].includes(page)) go('cases');
    reload();
  };
  function pick(target = 'new') {
    loadSample(target);
    reload();
    go(target);
  }
  function startOver() {
    reset();
    query('');
    toggle(false);
    customize(false);
    restart();
    go('cases');
    notify('Sample cases restored');
  }
  const allowed = (key: string) =>
    [
      'intake',
      'see',
      'audit',
      'export',
      ...(isMaker
        ? ['edit', 'start', 'recommend', 'train_author', 'voice_write']
        : ['approve', 'signoff', 'train_approve', 'voice_approve']),
    ].includes(key);
  if (page === 'apply' || page === 'track') return <Apply key={path} mode={page} token={ref} demo />;
  const context: Workspace = {
    publicDemo: true,
    sample: true,
    shadow: true,
    steps: [],
    route,
    notify,
    refresh: reload,
    allowed,
    info: { bank: 'Demo', location: 'Bangladesh', initialized: true, origin: '', sso: false },
    me: {
      id: isMaker ? maker : checker,
      base: role,
      role,
      name: 'Demo ' + role,
      branch: '*',
      email: '',
      method: 'Demo',
      state: 'Active',
      last: now(),
      permissions: { export: 'full' },
      limit,
    },
  };
  function nav(target: string, label: string, count?: number) {
    return (
      <button
        className={page === target ? 'active' : ''}
        onClick={() => {
          toggle(false);
          go(target);
        }}
      >
        {label}
        {count !== undefined && <span>{count}</span>}
      </button>
    );
  }
  return (
    <Context.Provider value={context}>
      <DeskContext.Provider
        value={{
          ...data,
          ...store.buffer,
          search,
          query,
          reload,
          pick,
          pendingFile: '',
          source: 'Sample applications.csv',
          intake: () => notify('Load the sample documents to try intake.'),
          clear: () => {
            clear();
            reload();
          },
          change: (docs) => {
            store.buffer.documents = docs;
            reload();
          },
          customize: () => customize(true),
        }}
      >
        <header className="topbar demo-bar">
          <button className="hamburger" aria-expanded={menu} aria-label="Menu" onClick={() => toggle(!menu)}>
            ☰
          </button>
          <a className="brand" href={back.href}>
            <img src={mark} alt="" />
            LoanAssay
          </a>
          <span className="demo-tag">Live demo</span>
          <input
            className="grow"
            aria-label="Search cases"
            ref={box}
            value={search}
            placeholder="Search cases, CIF or branch …   Ctrl K"
            onChange={(e) => {
              query(e.target.value);
              if (!lists.includes(page)) go('cases');
            }}
          />
          <div className="spacer" />
          <label className="row">
            <span className="wide-label">View as</span>
            <select aria-label="View as" value={role} onChange={(e) => changeRole(e.target.value as Role)}>
              <option>Maker</option>
              <option>Checker</option>
            </select>
          </label>
          <button className="demo-reset" onClick={startOver} title={resetLabel} aria-label={resetLabel}>
            <span aria-hidden="true">↻</span>{' '}
            <span lang={language} dir="auto">
              {resetLabel}
            </span>
          </button>
        </header>
        {menu && <button className="demo-shade" onClick={() => toggle(false)} aria-label="Close menu" />}
        <nav className={'rail demo-rail ' + (menu ? 'open' : '')}>
          <h4>Work</h4>
          {nav('cases', 'Cases', rows.length)}
          {nav('retail', 'Retail loans')}
          {nav('review', 'Review queue', rows.filter(review).length)}
          {nav('flagged', 'Flagged', rows.filter(flagged).length)}
          {isMaker && nav('bulk', 'Bulk upload')}
          {nav('manual', 'Manual sync')}
          {nav('documents', 'Document intake')}
          {nav('training', 'My training')}
          {nav('voice', 'Brand voice')}
          <h4>Monitor</h4>
          {nav('sync', 'Sync', data.pending)}
          {nav('audit', 'Audit log')}
          <h4>Try a case</h4>
          {nav('case/LN-26-0381/forensics', 'Trace a balance break')}
          {nav('case/LN-26-0381/cib', 'Compare CIB reports')}
          <button onClick={() => changeRole('Checker', 'case/LN-26-0378/decision')}>Decide as checker</button>
          <a className="demo-back" href={back.href}>
            ←{' '}
            <span lang={language} dir="auto">
              {backLabel}
            </span>
          </a>
        </nav>
        <main className="work" key={generation + role + path}>
          <aside className="demo-info">
            <div>
              <b lang={language} dir="auto">
                {fictional}
              </b>{' '}
              · Bangladesh ·{' '}
              <span lang={language} dir="auto">
                {notice}
              </span>
            </div>
            {lists.includes(page) ? (
              <a href="#case/LN-26-0381" lang={language} dir="auto">
                {openLabel} →
              </a>
            ) : page === 'case' && active?.stage === 'With checker' && isMaker ? (
              <button onClick={() => changeRole('Checker', 'case/' + ref + '/decision')}>
                Review as checker →
              </button>
            ) : page === 'case' && tab === 'decision' && !isMaker && active?.stage === 'Under review' ? (
              <button onClick={() => changeRole('Maker')}>Recommend as maker →</button>
            ) : (
              <a href="#cases">All cases →</a>
            )}
          </aside>
          {lists.includes(page) ? (
            <Queue />
          ) : page === 'case' && active ? (
            <Case />
          ) : page === 'audit' ? (
            <Audit />
          ) : page === 'retail' ? (
            <Retail />
          ) : page === 'training' ? (
            <Training />
          ) : page === 'voice' ? (
            <Voice />
          ) : page === 'documents' ? (
            <Documents />
          ) : page === 'manual' ? (
            <Manual />
          ) : page === 'sync' ? (
            <Sync />
          ) : page === 'bulk' && isMaker ? (
            <Bulk />
          ) : (page === 'attach' || page === 'new') && isMaker ? (
            <NewCase />
          ) : (
            <section className="panel">
              This page is unavailable in the current demo.{' '}
              <a className="link" href="#cases">
                Return to cases
              </a>
            </section>
          )}
        </main>
        {layout && <Customize close={() => customize(false)} />}
        {message && (
          <div className="toast" role="status">
            {message}
          </div>
        )}
      </DeskContext.Provider>
    </Context.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<Demo />);
