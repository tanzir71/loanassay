import { useRef, useState } from 'react';
import { Header, Button, Form, Field, go, api, Modal, Tag, Ring, useBank } from './ui';
import { type Document, open, legalForms, useDesk, pct } from './model';
import upload from './assets/upload.svg';
import check from './assets/check.svg';
import received from './assets/received.svg';
import alertIcon from './assets/alert.svg';
import label from './assets/label.svg';
export function Drop({
  count,
  active,
  close,
  over,
}: {
  count: number;
  active: string;
  close: () => void;
  over: (value: string) => void;
}) {
  const { route } = useBank(),
    current = route[0] === 'case' ? route[1] : '';
  const list = [
    ['new', 'New case', 'Sort files into the checklist and prefill case details.'],
    [
      'attach',
      current ? 'Add to this case' : 'Add to an existing case',
      current
        ? 'Add a version to ' + current + ' and keep the previous one.'
        : 'Match using e-TIN, NID or business name. Confirm the match after reading.',
    ],
    [
      'bulk',
      'Bulk import',
      'Drop a spreadsheet or a ZIP with a folder per applicant, or a Rosid intake pack.',
    ],
  ];
  if (current) list.unshift(...list.splice(1, 1));
  return (
    <Modal
      title={
        'Drop ' +
        count +
        ' file' +
        (count === 1 ? '' : 's') +
        (current ? ' on ' + current : ' to start a case')
      }
      close={close}
    >
      <div className="three">
        {list.map(([k, title, desc]) => (
          <div
            key={k}
            onDragEnter={() => over(k)}
            className={'soft method target ' + (active === k ? 'on' : '')}
          >
            <span className="tileIcon">{k === 'new' ? '⇧' : k === 'bulk' ? '▤' : '→'}</span>
            <b>{title}</b>
            <p className="grow">{desc}</p>
            <code>{active === k ? 'Release here' : 'Drop here'}</code>
          </div>
        ))}
      </div>
      <div className="row">
        <img src={check} alt="" />
        Files are read on this server. Duplicates are skipped by hash.
      </div>
    </Modal>
  );
}
export function Tray({ hide }: { hide: () => void }) {
  const { documents: docs, matches, pendingFile } = useDesk();
  return (
    <div className="tray stack">
      <div className="spread">
        <div className="row">
          <img src={received} alt="" />
          {docs.length} files received
        </div>
        <button onClick={hide}>Dismiss ×</button>
      </div>
      {pendingFile && (
        <>
          <progress />
          <code>Reading {pendingFile}</code>
        </>
      )}
      {matches.length > 0 ? (
        <div className="stack">
          {matches.slice(0, 3).map((m) => (
            <div key={m.ref} className="traymatch stack tight">
              <b>Looks like {m.name}</b>
              <small>Check the match before attaching the files.</small>
              <div className="row">
                <Button
                  onClick={() => {
                    go('attach/' + m.ref);
                    hide();
                  }}
                >
                  Add to {m.ref}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    go('new');
                    hide();
                  }}
                >
                  New case instead
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {docs.slice(-4).map((d) => (
        <div key={d.id} className="row">
          <img src={d.kind === 'Other' ? label : d.signals.length ? alertIcon : check} alt="" />
          <span className="grow cut">{d.kind === 'Other' ? d.file : d.kind}</span>
          <code>
            {d.kind === 'Other' ? 'choose a type' : d.signals.length ? d.signals.length + ' signals' : 'read'}
          </code>
        </div>
      ))}
      <button
        onClick={() => {
          go('new');
          hide();
        }}
      >
        Review files →
      </button>
    </div>
  );
}
export function Applicant({ token, bank }: { token: string; bank: string }) {
  const [done, set] = useState(false);
  return (
    <div className="panel stack public-upload">
      <h1>{bank} · Submit documents</h1>
      {done ? (
        <p>Files received. This link is now closed.</p>
      ) : (
        <Form
          submit={async (form) => {
            const response = await fetch('/api/submit', {
              method: 'POST',
              headers: { 'X-LoanAssay': '1', 'X-Upload-Token': token },
              body: new FormData(form),
            });
            if (!response.ok) throw new Error((await response.json()).detail);
            set(true);
          }}
        >
          <p>
            Choose a single document or a ZIP containing the requested files. This link can only be used once.
          </p>
          <input required type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.heic,.zip" />
          <Button variant="primary">Submit to {bank}</Button>
        </Form>
      )}
    </div>
  );
}
export function Documents({ docs }: { docs: Document[] }) {
  const { types, change } = useDesk();
  return (
    <div className="two">
      {docs.map((d) => (
        <div className="soft row" key={d.id}>
          <i className="paper" />
          <div className="grow stack tight">
            <div className="row">
              <select
                className="grow"
                aria-label={'Type of ' + d.file}
                disabled={!!d.pack}
                value={d.kind}
                onChange={(e) => change(docs.map((x) => (x === d ? { ...d, kind: e.target.value } : x)))}
              >
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button aria-label="Remove file" onClick={() => change(docs.filter((x) => x !== d))}>
                ×
              </button>
            </div>
            <code className="cut" title={d.file}>
              {d.file}
            </code>
            <small>
              {d.pack && (
                <>
                  Rosid · {d.pack.matched} of {d.pack.total} documents matched ·{' '}
                </>
              )}
              {d.reader} · {d.pages} pages
            </small>
            <div className="row">
              <Tag tone={d.kind === 'Other' ? 'amber' : d.signals.length ? 'red' : 'green'}>
                {d.kind === 'Other'
                  ? 'Choose type'
                  : d.signals.length
                    ? d.signals.length + ' signals'
                    : 'Read'}
              </Tag>
              <small>Scan · {d.scan}</small>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export const labels: Record<string, string> = {
  name: 'Business name',
  legal: 'Legal form',
  tin: 'e-TIN',
  nid: 'Proprietor NID',
  product: 'Product',
  amount: 'Amount requested ৳',
  branch: 'Branch code',
  external: 'Application ID',
  cif: 'CIF',
  rm: 'Relationship manager',
  turnover: 'Annual turnover ৳',
  guarantor: 'Guarantor',
  sister: 'Sister concern',
  established: 'Established',
  remarks: 'Remarks',
};
export const filesFor = (docs: Document[]) => Object.fromEntries(docs.map((d) => [d.id, d.kind]));
export function NewCase() {
  const { route, me, allowed, notify, publicDemo } = useBank(),
    { documents: docs, items, products, pick, pendingFile, intake, reload, clear, matches } = useDesk();
  const attaching = route[0] === 'attach',
    camera = useRef<HTMLInputElement>(null);
  const [entered, enter] = useState<Record<string, string>>({}),
    [send, request] = useState(false);
  const auto: Record<string, string> = {},
    source: Record<string, string> = {};
  for (const d of docs)
    for (const [k, v] of Object.entries(d.fields))
      if (!auto[k] && k in labels) {
        auto[k] = String(v);
        source[k] = d.file;
      }
  const values: Record<string, string> = {
    branch: me.branch === '*' ? '' : me.branch.split(',')[0],
    ...auto,
    ...entered,
  };
  const product = products[values.product] || Object.values(products)[0],
    amount = Number(values.amount || 0),
    legal = values.legal || legalForms[0];
  const conditions: Record<string, boolean> = {
    Always: true,
    'Above 5 lakh': amount > 500000,
    'Above 40 lakh': amount > 4000000,
    'Secured only': !!values.secured,
    'Limited company': legal === 'Limited company',
    Partnership: legal === 'Partnership',
  };
  const needed = product.checklist.filter((c) => c.enabled && conditions[c.condition]),
    missing = needed.filter((c) => !docs.some((d) => d.kind === c.kind)),
    received = needed.length - missing.length;
  const field = (k: string) => {
    const options = k === 'product' ? Object.keys(products) : k === 'legal' ? legalForms : [],
      numeric = k === 'amount' || k === 'turnover';
    const props = {
      id: 'field-' + k,
      required: ['name', 'amount', 'branch'].includes(k),
      value: k === 'product' ? product.name : k === 'legal' ? legal : (values[k] ?? ''),
      onChange: (e: { target: { value: string } }) => enter({ ...entered, [k]: e.target.value }),
    };
    return (
      <label key={k} className="field">
        <span className="spread">
          {labels[k]}
          {source[k] && !Object.hasOwn(entered, k) && <code className="cut">from {source[k]}</code>}
        </span>
        {options.length ? (
          <select {...props}>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={
              numeric ? 'number' : k === 'nid' && !allowed('identity') && !publicDemo ? 'password' : 'text'
            }
            min={k === 'amount' ? 1 : 0}
            step={numeric ? 'any' : undefined}
          />
        )}
      </label>
    );
  };
  const cancel = () => {
    clear();
    go('cases');
  };
  return (
    <>
      <Header title={attaching ? 'Add to an existing case' : 'New case'} path="Cases / Intake">
        <Button variant="ghost" onClick={cancel}>
          Cancel
        </Button>
        {!attaching && allowed('request') && (
          <Button
            variant="ghost"
            onClick={() => {
              request(true);
              notify('Enter case details to create a one-time applicant link.');
            }}
          >
            Prepare upload link
          </Button>
        )}
        <Button variant="ghost" onClick={() => go(attaching ? 'new' : 'attach')}>
          {attaching ? 'New case instead' : 'Add to existing case'}
        </Button>
        <Button variant="ghost" onClick={() => go('bulk')}>
          Start from LOS export
        </Button>
      </Header>
      <div className="stack">
        {publicDemo ? (
          <div className="la-drop capture">
            <span className="la-drop__icon">
              <img src={upload} alt="" />
            </span>
            <b className="la-drop__title">Try intake with sample documents</b>
            <span>
              Use the fictional file set below or enter made-up details. No files leave your browser.
            </span>
            <Button variant="primary" onClick={() => pick(route.join('/'))}>
              {attaching ? 'Load missing documents' : 'Load sample documents'}
            </Button>
          </div>
        ) : (
          <div className="la-drop capture">
            <span className="la-drop__icon">
              <img src={upload} alt="" />
            </span>
            <b className="la-drop__title">Drop the loan file here, or anywhere in LoanAssay</b>
            <span>
              Statements, licences, NID, audited accounts, CIB reports, land papers · PDF, JPG, PNG, HEIC or
              ZIP · up to 200 MB each
            </span>
            <div className="row wrap">
              <Button variant="primary" onClick={() => pick(route.join('/'))}>
                Browse files
              </Button>
              <Button onClick={() => camera.current?.click()}>Scan with phone</Button>
              <input
                hidden
                type="file"
                ref={camera}
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  intake([...(e.target.files || [])], route.join('/'));
                  e.target.value = '';
                }}
              />
              <Button variant="ghost" onClick={() => go('bulk')}>
                Bulk import · ZIP or CSV
              </Button>
            </div>
            <div className="row wrap">
              {['Sorted into the checklist', 'Read on this server', 'Missing items listed'].map((t) => (
                <span key={t} className="row">
                  <img src={check} alt="" />
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="aside stretch">
          <section className="panel stack">
            <div className="spread">
              <b>Just dropped · {docs.length} files</b>
              <code>{pendingFile ? 'Reading ' + pendingFile : 'Review types before saving'}</code>
            </div>
            <Documents docs={docs} />
            {!docs.length && !pendingFile && (
              <p className="muted">
                {publicDemo
                  ? 'You can also enter fictional details by hand.'
                  : 'You can also enter details by hand, then request the documents.'}
              </p>
            )}
            {matches.map((m) => (
              <button className="link" key={m.ref} onClick={() => go('attach/' + m.ref)}>
                Possible match · {m.name} · {m.ref} →
              </button>
            ))}
          </section>
          <section className="panel stack">
            {attaching ? (
              <Form
                submit={async (form) => {
                  const r = items.find((i) => i.ref === new FormData(form).get('case'));
                  if (!r) throw Error('Choose a case');
                  await api('cases/' + r.ref + '/attach', { revision: r.revision, files: filesFor(docs) });
                  clear();
                  reload();
                  go('case/' + r.ref + '/documents');
                }}
              >
                <Field label="Confirm destination">
                  <select
                    required
                    key={route[1]}
                    name="case"
                    defaultValue={route[1] || matches[0]?.ref || ''}
                  >
                    <option value="">Choose a case</option>
                    {items.filter(open).map((r) => (
                      <option key={r.ref} value={r.ref}>
                        {r.ref} · {r.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <p>Files with the same name become a new version. Identical copies are skipped.</p>
                <Button variant="primary" disabled={!docs.length || !!pendingFile}>
                  Attach files
                </Button>
              </Form>
            ) : (
              <Form
                submit={async (form) => {
                  const ref = await api<string>('cases', {
                    ...values,
                    legal,
                    product: product.name,
                    secured: !!values.secured,
                    amount,
                    turnover: +(values.turnover || 0),
                    files: filesFor(docs),
                  });
                  clear();
                  reload();
                  go('case/' + ref + (send || new FormData(form).has('ask') ? '/request' : ''));
                }}
              >
                <b>Case details · {docs.length ? 'filled from the files' : 'manual entry'}</b>
                <div className="row">
                  <Ring size={62} stroke={6} pct={pct(received, needed.length)} />
                  <div className="grow">
                    <b>
                      {received} of {needed.length} documents
                    </b>
                    <p className="small">
                      {missing.length
                        ? 'Missing · ' + missing.map((c) => c.kind).join(', ')
                        : 'All requested types present'}
                    </p>
                  </div>
                </div>
                <div className="stack tight">{Object.keys(labels).slice(0, 7).map(field)}</div>
                <label>
                  <input
                    type="checkbox"
                    checked={!!values.secured}
                    onChange={(e) => enter({ ...entered, secured: e.target.checked ? 'yes' : '' })}
                  />{' '}
                  Secured facility
                </label>
                <details>
                  <summary>Additional details</summary>
                  <div className="stack">{Object.keys(labels).slice(7).map(field)}</div>
                </details>
                {allowed('request') && (
                  <label>
                    <input
                      name="ask"
                      type="checkbox"
                      checked={send}
                      onChange={(e) => request(e.target.checked)}
                    />{' '}
                    Request missing documents after creation
                  </label>
                )}
                <Button variant="primary" disabled={!!pendingFile}>
                  {send ? 'Create case and prepare link' : 'Create case'}
                </Button>
              </Form>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
