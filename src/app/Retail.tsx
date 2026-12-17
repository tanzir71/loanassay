import { useState } from 'react';
import { CheckRow, CoverageBars, MonthDots, FileStatus } from '../components/retail';
import { Header, Button, Tag, Form, when, api, useBank, useLoad, go, csv, download } from './ui';
import { type Rules, type RetailCase, type RetailRow, type Link, taka, coverage } from './retailModel';
import { AuditEvent } from '../components/Solutions';
import './retail.css';
export function Retail() {
  const { route } = useBank();
  return route[1] ? <Review id={route[1]} tab={route[2] || 'overview'} /> : <Portfolio />;
}
const routes = ['All', 'Eligible', 'Needs review', 'On hold', 'Declined', 'Invited', 'Offered', 'Accepted'];
const routeName = (c: RetailRow) =>
  c.stage === 'Under review' ? (c.eligible ? 'Eligible' : 'Needs review') : c.stage;
function Portfolio() {
  const { allowed, publicDemo } = useBank();
  const [filter, select] = useState('All');
  const [data, load] = useLoad<{ items: RetailRow[]; rules: Rules }>('retail');
  const [drawer, open] = useState(false);
  const [rules, show] = useState(false);
  const [search, find] = useState('');
  if (!data) return <p>Opening applications…</p>;
  const rows = data.items;
  const today = rows.filter(
    (r) => r.submitted && new Date(r.submitted * 1000).toDateString() === new Date().toDateString(),
  ).length;
  const times = rows
    .flatMap((r) => (r.offered && r.submitted ? [(r.offered - r.submitted) / 3600] : []))
    .sort((a, b) => a - b);
  const counts = (name: string) => rows.filter((r) => name === 'All' || name === routeName(r));
  const visible = counts(filter).filter((r) =>
    (r.ref + ' ' + r.name + ' ' + r.product).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Header path="Work" title="Retail · small loans">
        {allowed('export') && (
          <Button onClick={async () => download('retail.csv', await api<string>('retail/export', {}))}>
            Export queue
          </Button>
        )}
        <Button onClick={() => show(!rules)}>Product rules</Button>
        {publicDemo && <Button onClick={() => go('apply/sample')}>Try applicant view</Button>}
        {allowed('start') && (
          <Button variant="primary" onClick={() => open(true)}>
            Send apply link
          </Button>
        )}
      </Header>
      <div className="stack">
        {rules && (
          <section className="panel stack">
            <h2>Product rules</h2>
            {Object.entries(data.rules).map(([p, r]) => (
              <div key={p} className="soft">
                <b>{p}</b> · {taka(r.minimum)} to {taka(r.maximum)} · {r.rate}% · {r.terms.join(', ')} months
                · score ≥ {r.score}, debt below {r.debt}%, up to {r.multiple}× salary
              </div>
            ))}
            <p>Administrators can update terms through Retail rules. A checker confirms each offer.</p>
          </section>
        )}
        <div className="panel retail-stats">
          {[
            ['Applications today', today],
            ['With a Ledger file', rows.filter((r) => r.file !== 'none').length],
            ['Eligible for review', counts('Eligible').length],
            [
              'Median time to offer',
              times.length
                ? (
                    (times[Math.floor(times.length / 2)] + times[Math.floor((times.length - 1) / 2)]) /
                    2
                  ).toFixed(1) + ' h'
                : '—',
            ],
          ].map(([label, n]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{n}</strong>
              {typeof n === 'number' ? (
                <div>
                  <i style={{ width: (rows.length ? (100 * n) / rows.length : 0) + '%' }} />
                </div>
              ) : (
                <small>{times.length} confirmed offers</small>
              )}
            </div>
          ))}
        </div>
        <div className="panel spread retail-nav">
          <div className="row wrap">
            {routes.map((k) => (
              <button key={k} aria-pressed={k === filter} onClick={() => select(k)}>
                {k} <small>{counts(k).length}</small>
              </button>
            ))}
          </div>
          <input
            placeholder="Search retail loans"
            aria-label="Search retail loans"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        <div className="panel scroll">
          <table className="retail-table">
            <thead>
              <tr>
                {[
                  'Applicant',
                  'Product',
                  'Amount',
                  'Docs',
                  'Bengal Ledger',
                  'Score',
                  'Suggested terms',
                  'Route',
                  'Received',
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.ref} onClick={() => go('retail/' + r.ref)}>
                  <td>
                    <button className="retail-name">
                      <b>{r.name}</b>
                      <code>{r.ref}</code>
                    </button>
                  </td>
                  <td>{r.product}</td>
                  <td>{taka(r.amount)}</td>
                  <td>{r.count || 0}</td>
                  <td>
                    <Tag tone={r.file === 'checked' ? 'green' : r.file === 'review' ? 'amber' : 'neutral'}>
                      {
                        {
                          checked: 'File checked',
                          review: 'File to review',
                          none: r.stage === 'Invited' ? 'Pending' : 'Documents only',
                          reading: 'Reading file',
                        }[r.file]
                      }
                    </Tag>
                  </td>
                  <td>
                    {r.score ?? '—'}
                    {r.score !== null && (
                      <span className="score-track">
                        <i
                          style={{
                            width: r.score + '%',
                            background: r.score >= 70 ? 'var(--green)' : 'var(--amber)',
                          }}
                        />
                      </span>
                    )}
                  </td>
                  <td>{r.stage === 'Invited' ? '—' : r.rate + '% · ' + r.months + ' months'}</td>
                  <td>
                    <Tag tone={r.stage === 'Declined' ? 'red' : r.eligible ? 'green' : 'blue'}>
                      {routeName(r)}
                    </Tag>
                  </td>
                  <td>{when(r.submitted || r.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && <p>No matching applications. Issue a link to start a new file.</p>}
        </div>
        {allowed('start') && !publicDemo && <Bulk reload={load} />}
      </div>
      {drawer && (
        <Drawer
          rules={data.rules}
          close={() => {
            open(false);
            load();
          }}
        />
      )}
    </>
  );
}
function Bulk({ reload }: { reload: () => void }) {
  const [n, count] = useState(0);
  return (
    <details className="panel">
      <summary>Bulk invitations · CSV or Excel</summary>
      <Form
        submit={async (form) => {
          const r = await api<{ count: number; links: Link[] }>(
            'retail/bulk?commit=' + !!n,
            new FormData(form),
          );
          if (n) {
            csv('private-invitations.csv', [
              ['reference', 'contact', 'private_link', 'expires'],
              ...r.links.map((l) => [l.ref, l.contact, l.url, when(l.expires)]),
            ]);
            count(0);
            form.reset();
            reload();
          } else count(r.count);
        }}
      >
        <p>
          Keep the link file private. Deliver one link to each applicant through the bank’s approved channel.
          No messages are sent automatically.
        </p>
        <div className="row wrap">
          <Button
            type="button"
            onClick={() =>
              csv('invitations.csv', [
                ['external', 'name', 'contact', 'branch', 'product', 'days'],
                ['SAMPLE-1', 'Sample customer', 'sample@example.test', '0112', 'Wedding', '7'],
              ])
            }
          >
            Get template
          </Button>
          <input name="file" accept=".csv,.xlsx" required type="file" onChange={() => count(0)} />
          <Button>{n ? 'Create and download ' + n + ' links' : 'Check invitations'}</Button>
        </div>
      </Form>
    </details>
  );
}
function Drawer({ rules, close, existing }: { rules: Rules; close: () => void; existing?: string }) {
  const { publicDemo, info, notify } = useBank();
  const [link, ready] = useState<Link>();
  const [product, select] = useState(Object.keys(rules)[0]);
  const [channel, send] = useState('SMS');
  const [days, expire] = useState(7);
  const preview =
    info.bank +
    ' · ' +
    (existing
      ? 'Open your private application link.'
      : 'Apply for a ' + product.toLowerCase() + ' loan. You can choose documents only.') +
    ' Valid ' +
    days +
    ' days. ' +
    (link?.url || ' [Private link]');
  return (
    <div
      className="retail-cover"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <aside className="retail-drawer" role="dialog" aria-modal="true" aria-label="Send an apply link">
        <h1>{existing ? 'Issue a replacement link' : 'Send an apply link'}</h1>
        <p>
          {existing
            ? 'This invalidates the previous link.'
            : 'Applicants use their phone browser. Nothing to install.'}
        </p>
        <Form
          submit={async (f) => {
            const v = Object.fromEntries(new FormData(f));
            ready(
              await api<Link>(
                existing ? 'retail/case/' + existing + '/resend?days=' + days : 'retail/invite',
                { ...v, product, days },
              ),
            );
          }}
        >
          {!existing && (
            <>
              <label>
                Applicant name
                <input
                  name="name"
                  autoFocus
                  minLength={2}
                  required
                  defaultValue={publicDemo ? 'Sample Applicant' : ''}
                  readOnly={!!link}
                />
              </label>
              <label>
                Loan
                <select value={product} onChange={(e) => select(e.target.value)} disabled={!!link}>
                  {Object.keys(rules).map((k) => (
                    <option key={k} value={k}>
                      {k} loan · up to {taka(rules[k].maximum)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Applicant phone or email
                <input
                  name="contact"
                  required
                  defaultValue={publicDemo ? 'sample@example.test' : ''}
                  readOnly={!!link}
                />
              </label>
              <label>
                Branch code
                <input name="branch" placeholder="Your branch" readOnly={!!link} />
              </label>
            </>
          )}
          <label>
            Send by
            <select value={channel} onChange={(e) => send(e.target.value)}>
              {['SMS', 'Email', 'Copy link'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Link is valid for
            <select value={days} onChange={(e) => expire(+e.target.value)} disabled={!!link}>
              {[1, 3, 7, 14].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </label>
          <div className="apply-dark">
            <small>WHAT THE APPLICANT GETS</small>
            <p>{preview}</p>
          </div>
          {publicDemo ? (
            <p>Fictional data only. This preview stays in the tab.</p>
          ) : (
            <p>Send using the bank’s approved channel. No message has been sent.</p>
          )}
          {link ? (
            <>
              <p>Link ready · {link.ref}</p>
              {publicDemo ? (
                <Button variant="primary" type="button" onClick={() => go(link.url)}>
                  Open applicant preview
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(channel === 'Copy link' ? link.url : preview);
                      notify('Copied private link');
                    }}
                  >
                    Copy {channel === 'Copy link' ? 'link' : 'message'}
                  </Button>
                  {channel === 'SMS' && !link.contact.includes('@') && (
                    <a
                      href={
                        'sms:' + encodeURIComponent(link.contact) + '?body=' + encodeURIComponent(preview)
                      }
                    >
                      Open SMS draft
                    </a>
                  )}
                  {channel === 'Email' && link.contact.includes('@') && (
                    <a
                      href={
                        'mailto:' + encodeURIComponent(link.contact) + '?body=' + encodeURIComponent(preview)
                      }
                    >
                      Open email draft
                    </a>
                  )}
                </>
              )}
            </>
          ) : (
            <Button variant="primary">Create private link</Button>
          )}
          <Button type="button" onClick={close}>
            {link ? 'Done' : 'Cancel'}
          </Button>
        </Form>
      </aside>
    </div>
  );
}
function Review({ id, tab }: { id: string; tab: string }) {
  const { allowed, publicDemo, notify } = useBank();
  const path = 'retail/case/' + id;
  const [c, load] = useLoad<RetailCase>(path);
  const [drawer, open] = useState(false);
  const jump = (name: string) => go('retail/' + id + '/' + name);
  if (!c) return <p>Opening review…</p>;
  const v = c.verification;
  const l = c.ledger;
  const active = ['Under review', 'On hold'].includes(c.stage);
  const titled = ['Overview', 'Documents', 'Bengal Ledger file', 'CIB', 'Decision', 'Audit'];
  return (
    <>
      <Header path={'Retail / ' + id} title={c.name} status={<Tag tone="blue">{c.stage}</Tag>}>
        <Button onClick={() => go('retail')}>All retail loans</Button>
        <Button onClick={load}>Refresh</Button>
        {allowed('start') && <Button onClick={() => open(true)}>Resend link</Button>}
        {active && allowed('see') && (
          <Button variant="primary" onClick={() => jump('decision')}>
            {allowed('approve') ? 'Decide' : 'Review evidence'}
          </Button>
        )}
      </Header>
      <div className="stack">
        <div className="panel stack">
          <div className="spread">
            <b>
              {c.product} loan · {taka(c.amount)} for {c.months} months
            </b>
            <div className="row wrap">
              Score {c.score ?? '—'} · Ledger {l ? l.coverage + ' months' : '—'} · CIB {v?.cib || '—'} · Debt{' '}
              {c.debt === null ? '—' : c.debt + '%'}
            </div>
          </div>
          {allowed('see') && (
            <div className="retail-nav row wrap">
              {titled.map((label, i) => {
                const key = ['overview', 'documents', 'file', 'cib', 'decision', 'audit'][i];
                return (
                  <button key={key} aria-pressed={tab === key} onClick={() => jump(key)}>
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {!allowed('see') ? (
          <p>For status only. Ask an officer to review the evidence.</p>
        ) : tab === 'file' ? (
          l ? (
            <div className="solution-pair">
              <section className="panel stack">
                <FileStatus
                  pass={c.checks!.filter((d) => d.ok).length}
                  review={c.checks!.filter((d) => !d.ok).length}
                />
                <div>
                  {c.checks!.map((r) => (
                    <CheckRow
                      key={r.title}
                      title={r.title}
                      detail={r.detail}
                      status={r.ok ? 'pass' : 'warn'}
                    />
                  ))}
                </div>
                <p className="soft">
                  A CSV can be edited before upload. A file hash and matching values cannot prove its origin.
                  Verify any gaps against the statement.
                </p>
              </section>
              <div className="stack">
                <section className="panel stack">
                  <h2>Days with transactions, per month</h2>
                  <CoverageBars months={coverage(l.months)} />
                  <div className="spread">
                    {l.months[0].label} — {l.months.at(-1)?.label}
                  </div>
                </section>
                <section className="panel stack">
                  <h2>Upload record</h2>
                  <p>
                    {l.rows.toLocaleString()} rows · {l.coverage} months
                  </p>
                  <code>{l.hash}</code>
                  <p>{when(c.submitted || 0)} · This application only. The original CSV is discarded.</p>
                </section>
              </div>
            </div>
          ) : (
            <section className="panel">
              No Ledger file. Use the statement and the documents-only review.
            </section>
          )
        ) : tab === 'documents' ? (
          <section className="panel stack">
            <h2>Submitted documents</h2>
            {c.documents?.map((d) => (
              <div key={d.id} className="soft spread">
                <b>{d.kind}</b>
                {allowed('identity') && !publicDemo ? (
                  <a href={'/api/' + path + '/file/' + d.id}>Download original</a>
                ) : (
                  <span>
                    {d.pages} pages · {publicDemo ? 'Sample' : 'Restricted original'}
                  </span>
                )}
              </div>
            ))}
            <p>Check ID, selfie and statement manually using approved records.</p>
          </section>
        ) : tab === 'cib' ? (
          <section className="panel stack">
            <h2>CIB · {v?.cib || 'Not reviewed'}</h2>
            <p>
              {v?.reason || 'Verify the bureau record outside the app and record the outcome in Decision.'}
            </p>
          </section>
        ) : tab === 'audit' ? (
          <section className="panel stack">
            <h2>Audit trail</h2>
            {c.events?.map((e, i) => (
              <AuditEvent key={i} time={when(e.at)} event={e.actor + ' · ' + e.event.replaceAll('_', ' ')} />
            ))}
          </section>
        ) : tab === 'decision' ? (
          <div className="solution-pair">
            <section className="panel stack">
              <h2>Evidence and eligibility</h2>
              {active && allowed('edit') ? (
                <Form
                  key={c.revision}
                  submit={async (f) => {
                    const input = new FormData(f);
                    await api(path + '/verify', {
                      ...Object.fromEntries(input),
                      matched: input.has('matched'),
                      documents: input.has('documents'),
                      revision: c.revision,
                    });
                    notify('Evidence saved');
                    load();
                  }}
                >
                  <label>
                    Monthly salary from statement
                    <input type="number" required min={1} name="salary" defaultValue={v?.salary} />
                  </label>
                  <label>
                    Other monthly EMIs
                    <input type="number" required min={0} name="emi" defaultValue={v?.emi} />
                  </label>
                  <label>
                    Bank-assessed score (0–100)
                    <input name="score" type="number" min={0} max={100} required defaultValue={v?.score} />
                  </label>
                  <label>
                    CIB
                    <select name="cib" defaultValue={v?.cib || 'Unknown'}>
                      <option>Unknown</option>
                      <option>Clear</option>
                      <option>Review</option>
                    </select>
                  </label>
                  <label>
                    <input type="checkbox" name="matched" defaultChecked={v?.matched} /> Contact matches the
                    bank’s verified NID record
                  </label>
                  <label>
                    <input type="checkbox" name="documents" defaultChecked={v?.documents} /> Identity, selfie
                    and statement reviewed
                  </label>
                  <textarea
                    required
                    name="reason"
                    minLength={4}
                    placeholder="Evidence reviewed and any discrepancies"
                    defaultValue={v?.reason}
                  />
                  <Button variant="primary">Save evidence</Button>
                </Form>
              ) : (
                <p>{v ? v.by + ' · ' + v.reason : 'Awaiting evidence review.'}</p>
              )}
            </section>
            <section className="panel stack">
              <h2>Officer decision</h2>
              <p>
                {c.eligible ? 'Within product limits' : 'Eligibility checks pending or outside limits'} ·{' '}
                {taka(c.monthly)} a month
              </p>
              {active && allowed('approve') ? (
                <Form
                  submit={async (f) => {
                    await api(path + '/decision', {
                      ...Object.fromEntries(new FormData(f)),
                      revision: c.revision,
                    });
                    load();
                    notify('Decision recorded');
                  }}
                >
                  <select name="action" aria-label="Decision">
                    <option value="hold">Hold for review</option>
                    <option value="offer" disabled={!c.eligible}>
                      Confirm offer
                    </option>
                    <option value="decline">Decline</option>
                  </select>
                  <textarea required name="reason" minLength={4} placeholder="Reason for this decision" />
                  <Button variant="primary">Record retail decision</Button>
                </Form>
              ) : (
                <p>
                  {c.decision
                    ? c.decision.by + ' · ' + c.decision.reason
                    : 'An independent checker confirms the offer.'}
                </p>
              )}
            </section>
          </div>
        ) : (
          <Overview c={c} />
        )}
      </div>
      {drawer && (
        <Drawer
          rules={c.rules || {}}
          existing={id}
          close={() => {
            open(false);
            load();
          }}
        />
      )}
    </>
  );
}
function Overview({ c }: { c: RetailCase }) {
  const r = c.rules[c.product],
    v = c.verification,
    l = c.ledger;
  const max = Math.max(1, ...(l?.months.flatMap((m) => [m.income, m.out]) || []));
  return (
    <div className="solution-pair">
      <div className="stack">
        <div className="apply-dark retail-proposal">
          <div>
            <small>ELIGIBILITY</small>
            <h1>
              {c.score ?? '—'} <small>of 100 · {c.eligible ? 'Eligible' : 'Needs review'}</small>
            </h1>
            <p>
              {l
                ? l.months.filter((m) => m.salary > 0).length + ' months with salary credits'
                : 'Documents path'}
            </p>
            <p>{v?.documents ? 'Documents reviewed' : 'Verify supporting documents'}</p>
          </div>
          <div>
            <small>SUGGESTED TERMS</small>
            <h1>{taka(c.amount)}</h1>
            <b>
              {c.rate}% · {c.months} months · {taka(c.monthly)} monthly
            </b>
            <p>
              RL-02 · Score {r.score}+, debt below {r.debt}%, up to {r.multiple}× monthly salary.
            </p>
          </div>
        </div>
        {l && (
          <section className="panel stack">
            <h2>Money in and out, by month</h2>
            <p>Income in navy · Spending in teal</p>
            <div className="retail-chart">
              {l.months.map((m) => (
                <div key={m.label} title={m.label + ' · ' + taka(m.income) + ' in · ' + taka(m.out) + ' out'}>
                  <i style={{ height: (m.income / max) * 100 + '%' }} />
                  <i style={{ height: (m.out / max) * 100 + '%' }} />
                  <small>{m.label.slice(5)}</small>
                </div>
              ))}
            </div>
            <div className="soft spread">
              <span>Average existing EMI payments</span>
              <b>{taka(l.emi)}</b>
            </div>
          </section>
        )}
        {l?.spending && (
          <section className="panel stack">
            <h2>Where the money goes</h2>
            <p>Estimated monthly spending by transaction description</p>
            {Object.entries(l.spending).map(([key, value]) => (
              <div className="spend-line" key={key}>
                <span>{key}</span>
                <i
                  style={{
                    width: (100 * value) / Math.max(1, ...Object.values(l.spending!)) + '%',
                    background: key === 'Loan EMIs' ? 'var(--navy)' : undefined,
                  }}
                />
                <b>{taka(value)}</b>
              </div>
            ))}
          </section>
        )}
      </div>
      <div className="stack">
        <section className="panel stack">
          <h2>Debt burden after this loan</h2>
          <h1>{c.debt === null ? 'Pending' : c.debt + '%'}</h1>
          <progress max="100" value={c.debt || 0} />
          <p>
            Existing EMIs {v ? taka(v.emi) : '—'} · New payment {taka(c.monthly)} · Limit {r.debt}%
          </p>
        </section>
        {l && (
          <section className="panel stack">
            <h2>Behaviour signals</h2>
            <MonthDots label="Salary credits" months={l.months.map((m) => !!m.salary)} />
            <MonthDots label="Bills without late markers" months={l.months.map((m) => m.bills && !m.late)} />
            <p>Days with transactions · {l.months.reduce((n, m) => n + m.days, 0)}</p>
          </section>
        )}
        <section className="panel stack">
          <h2>Before you decide</h2>
          {c.checks
            ?.filter((k) => !k.ok)
            .map((k) => (
              <p key={k.title}>
                {k.title} · {k.detail}
              </p>
            ))}
          <p>
            Signals are for manual review. The bank score comes from the evidence review. A different officer
            confirms the offer.
          </p>
        </section>
      </div>
    </div>
  );
}
