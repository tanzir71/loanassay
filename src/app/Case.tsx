import { useState } from 'react';
import {
  CaseTabs,
  Ring,
  RatingScale,
  Button,
  Tag,
  api,
  money,
  when,
  go,
  useBank,
  useLoad,
  Form,
  Field,
  Modal,
  csv,
  download,
  SparkBars,
  Bullet,
} from './ui';
import { type Loan, ink, useDesk, codes, severity, severityInk, seq, sum, pct } from './model';
import {
  CaseContext,
  useCase,
  type Detail,
  type Flow,
  decisionWords,
  financialNames,
  date,
} from './caseData';
import { Stage, Meter, Bars } from './Queue';
import { Cib } from './Cib';
import './case.css';

const grades = ['1', '2', '3', '4', '5', '6'];
const titles = [
  'Document authenticity',
  'CIB conduct',
  'Cash flow stability',
  'Collateral cover',
  'Sector',
  'KYC and management',
];
const tabs = [
  'Overview',
  'Documents',
  'CIB',
  'Scorecard',
  'Statements & cash flow',
  'Forensics',
  'Decision',
  'Audit',
];
const keys = ['overview', 'documents', 'cib', 'scorecard', 'cash', 'forensics', 'decision', 'audit'];
function summary(c: Detail) {
  return c.blocked
    ? 'Approval blocked · check CIB status and report dates'
    : c.referral
      ? 'Refer to credit committee · policy threshold'
      : c.risk === null
        ? 'Complete CIB, document and debt service inputs'
        : c.missing.length
          ? 'Awaiting ' + c.missing.length + ' required documents'
          : 'Ready for human review';
}
function Gauge({ score }: { score: number | null }) {
  const point = (n: number, r: number) => [
    120 - Math.cos((n * Math.PI) / 100) * r,
    115 - Math.sin((n * Math.PI) / 100) * r,
  ];
  const [x, y] = point(score ?? 0, 98);
  return (
    <svg
      className="gauge"
      viewBox="0 0 240 136"
      role="img"
      aria-label={'Overall risk ' + (score ?? 'pending')}
    >
      {['#168151', 'var(--teal)', '#e9c360', '#da7534', 'var(--red)'].map((color, i) => (
        <path
          key={color}
          fill="none"
          stroke={score == null ? 'var(--line)' : color}
          strokeWidth={17}
          d={'M' + point(i * 20, 98).join(' ') + ' A98 98 0 0 1 ' + point((i + 1) * 20 - 0.65, 98).join(' ')}
        />
      ))}
      {score != null && <circle cx={x} cy={y} r="6" fill="white" stroke="var(--ink)" strokeWidth={3} />}
      <text x="120" y="95" textAnchor="middle" fontSize={32} fontWeight={600} fill="var(--ink)">
        {score ?? '—'}
      </text>
      <text x="16" y="132" fontSize="10">
        0
      </text>
      <text x="204" y="132" fontSize="10">
        100
      </text>
    </svg>
  );
}
function Factors() {
  const { c } = useCase();
  return (
    <section className="panel stack">
      <div className="spread">
        <b>What drives the score</b>
        <code>weight · score</code>
      </div>
      {titles.map((k, i) => {
        const v = c.factors[i];
        return (
          <div className="factor" key={k}>
            <span>
              {k}
              {i === 3 ? ' · ' + c.cover + '×' : ''}
            </span>
            <Meter value={v ?? 0} />
            <code>{c.weights[i]}%</code>
            <code style={{ color: v != null ? ink(v) : undefined }}>{v ?? '—'}</code>
          </div>
        );
      })}
    </section>
  );
}
function Timeline() {
  const { c } = useCase();
  return (
    <section className="panel stack">
      <b>Timeline</b>
      <div className="timeline">
        <div>
          Case created · {c.origin}
          <code>
            {when(c.created)} · {c.maker}
          </code>
        </div>
        {c.history.map((h, i) => (
          <div key={i}>
            {decisionWords[h.operation] || h.operation} {h.state}
            <code>
              {when(h.at)} · {h.by}
            </code>
            {h.reason && <small>{h.reason}</small>}
          </div>
        ))}
        <div>
          {c.stage}
          <code>Now</code>
        </div>
      </div>
    </section>
  );
}
function Home() {
  const { c, jump } = useCase(),
    flags = c.flags.filter((f) => !f.review),
    docs = c.documents.filter((d) => !d.superseded);
  return (
    <div className="stack">
      <div className="risk-top">
        <div className="panel stack">
          <div className="spread">
            <b>Overall risk</b>
            <code>
              policy v{c.rules.version} · {date(c.updated)}
            </code>
          </div>
          <div className="dial">
            <Gauge score={c.risk} />
            <span>
              {c.grade
                ? 'Grade ' +
                  c.grade +
                  ' · ' +
                  (c.risk! >= 55 ? 'High risk' : c.risk! >= 30 ? 'Moderate risk' : 'Lower risk')
                : 'Inputs pending'}
            </span>
          </div>
          <button
            onClick={() => jump('decision')}
            className={'notice ' + (c.blocked || c.referral ? 'warning' : '')}
          >
            {summary(c)}
          </button>
        </div>
        <Factors />
        <div className="panel stack">
          <div className="spread">
            <b>Flags by severity</b>
            <code>{flags.length} open</code>
          </div>
          <div className="four tight">
            {severity.map((k, i) => (
              <button
                key={k}
                className="count"
                onClick={() => jump('forensics')}
                style={{
                  color: severityInk[i],
                  background: 'color-mix(in srgb, ' + severityInk[i] + ' 10%, white)',
                }}
              >
                <strong>{flags.filter((f) => f.level === k).length}</strong>
                {k}
              </button>
            ))}
          </div>
          <div className="stack tight">
            {flags.slice(0, 5).map((f) => (
              <button
                className="flagitem"
                key={f.id}
                style={{ borderColor: severityInk[severity.indexOf(f.level)] }}
                onClick={() => jump('forensics')}
              >
                {f.message}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="risk-bottom">
        <section className="panel stack">
          <div className="spread">
            <b>Documents · authenticity</b>
            <code>
              {docs.length} files · {new Set(docs.map((d) => d.source)).size} sources
            </code>
          </div>
          <div>
            {docs.map((d) => (
              <button key={d.id} className="docline" onClick={() => jump('documents/' + d.id)}>
                <Ring size={18} stroke={3} pct={d.score ?? 0} color={ink(d.score ?? 0)} />
                <span className="grow cut">
                  <b>{d.file}</b>
                  <small>
                    {d.source} · {d.kind}
                  </small>
                </span>
                <small>{d.verified}</small>
                <code style={{ color: ink(d.score ?? 0) }}>{d.score ?? '—'}</code>
              </button>
            ))}
            {!docs.length && <p>Awaiting documents.</p>}
          </div>
        </section>
        <section className="panel stack ratings">
          <b>Ratings at a glance</b>
          <RatingScale
            title="ICRRS grade · entered by officer"
            valueLabel={c.financial.icrrs ? c.financial.icrrs + ' of 6' : 'Pending'}
            steps={grades}
            active={(c.financial.icrrs || 0) - 1}
          />
          <RatingScale
            title="CIB status · worst party"
            valueLabel={c.worst || 'Pending'}
            steps={[...codes]}
            active={c.worst ? codes.indexOf(c.worst) : -1}
            color="var(--amber)"
          />
          <RatingScale
            title="Cash flow rating"
            valueLabel={String(c.cash ?? 'Pending')}
            steps={['Weak', 'Fair', 'Good', 'Strong']}
            active={c.cash == null ? -1 : c.rules.bands.filter((v) => c.cash! >= v).length}
          />
          <div>
            <div className="spread">
              <small>Debt service cover</small>
              <b>
                {c.dscr ?? '—'}× · target {c.policy.cover}×
              </b>
            </div>
            <Bullet
              width={220}
              value={c.dscr ?? 0}
              target={c.policy.cover}
              max={Math.max(c.policy.cover * 2, c.dscr || 0)}
            />
          </div>
        </section>
        <Timeline />
      </div>
    </div>
  );
}
function Docs() {
  const { c, save, editable, jump } = useCase(),
    { route, allowed } = useBank(),
    { types } = useDesk();
  const d = c.documents.find((d) => d.id === route[3]) || c.documents[0];
  return (
    <div className="wide">
      <section className="panel stack">
        <b>
          Checklist · {c.needed.length - c.missing.length} of {c.needed.length}
        </b>
        {c.needed.map((k) => (
          <span key={k} className={c.missing.includes(k) ? 'error' : 'good'}>
            {c.missing.includes(k) ? '○' : '✓'}　{k}
          </span>
        ))}
        {c.packs?.map((p) => (
          <div className="soft stack" key={p.hash}>
            <b>
              Rosid · {p.matched} of {p.total} documents matched
            </b>
            <span>
              v{p.version} · {p.captured}
            </span>
            {p.missing.length > 0 && <span>Missing · {p.missing.join(', ')}</span>}
          </div>
        ))}
        <h4>Files and versions</h4>
        {c.documents.map((f) => (
          <button
            key={f.id}
            className={'party ' + (d === f ? 'selected' : '')}
            onClick={() => jump('documents/' + f.id)}
          >
            {f.file} · v{f.version}
            <br />
            <small>{f.superseded ? 'Superseded' : f.kind}</small>
          </button>
        ))}
      </section>
      <section className="panel stack">
        {d ? (
          <>
            <div className="spread">
              <h2>
                {d.file} · v{d.version}
              </h2>
              {!!d.hints?.length && (
                <div className="soft stack">
                  <b>From Rosid · Unverified hints</b>
                  {d.hints.map((h, i) => (
                    <span key={i}>
                      {Object.entries(h)
                        .map(([k, v]) => k + ' ' + String(v))
                        .join(' · ')}
                    </span>
                  ))}
                </div>
              )}
              {allowed('identity') && d.reader !== 'Sample' && (
                <a className="link" href={'/api/original/' + d.id}>
                  Download original ↓
                </a>
              )}
            </div>
            <div className="row wrap">
              <Tag>{d.kind}</Tag>
              <Tag>{d.verified}</Tag>
              <span>
                {d.reader} · {d.pages} pages · scan {d.scan || '—'}
              </span>
            </div>
            <code>SHA-256 · {d.sha}</code>
            {d.note && <p>{d.note}</p>}
            {Object.entries(d.fields).map(([k, v]) => (
              <div key={k} className="spread">
                <b>{k}</b>
                <code>{v}</code>
              </div>
            ))}
            {d.text && (
              <details>
                <summary>Extracted text</summary>
                <pre>{d.text}</pre>
              </details>
            )}
            {d.signals.map((s, i) => (
              <div className="soft" key={i}>
                {s.join(' · ')}
              </div>
            ))}
            {editable && !d.superseded && (
              <>
                <Form
                  submit={async (f) => save('label', { state: new FormData(f).get('kind'), source: d.id })}
                >
                  <div className="row">
                    <select name="kind" defaultValue={d.kind} aria-label="Document type">
                      {types.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <Button>Update type</Button>
                  </div>
                </Form>
                <Form
                  submit={async (f) =>
                    save('verify', { source: d.id, ...Object.fromEntries(new FormData(f)) })
                  }
                >
                  <h2>Record issuer check</h2>
                  <p>
                    Verify independently with{' '}
                    {c.policy.checklist.find((r) => r.kind === d.kind)?.source || 'the issuer'} before
                    recording a result.
                  </p>
                  <div className="row">
                    <select name="state" defaultValue={d.verified} aria-label="Issuer result">
                      {['Pending', 'Verified', 'Mismatch'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <input name="reason" placeholder="Evidence reference and reason" required minLength={3} />
                    <Button variant="primary">Save check</Button>
                  </div>
                </Form>
              </>
            )}
          </>
        ) : (
          <p>Add files to begin review.</p>
        )}
      </section>
    </div>
  );
}
function Forensics() {
  const { c, save, editable, jump } = useCase();
  return (
    <div className="stack">
      <p>Signals identify checks for a reviewer. A signal alone does not establish fraud.</p>
      {!c.flags.length && <div className="panel">No active signals in the available evidence.</div>}
      {c.flags.map((f) => {
        const d = c.documents.find((d) => d.id === f.source);
        return (
          <section key={f.id} className="panel stack">
            <div className="spread">
              <div className="row">
                <Tag tone={f.level === 'Critical' ? 'red' : 'amber'}>{f.level}</Tag>
                <b>{f.message}</b>
              </div>
              <button
                className="link"
                onClick={() => jump(d ? 'documents/' + d.id : f.source === 'flows' ? 'cash' : 'cib')}
              >
                {d?.file || f.code} →
              </button>
            </div>
            {f.review && (
              <p>
                {f.review.state} · {f.review.reason} · {f.review.by}
              </p>
            )}
            {editable && (
              <Form
                submit={async (form) => {
                  await save('review', { source: f.id, ...Object.fromEntries(new FormData(form)) });
                }}
              >
                <div className="row">
                  <select name="state" aria-label="Disposition">
                    <option>Confirmed</option>
                    <option>Dismissed</option>
                  </select>
                  <input name="reason" placeholder="Review evidence and rationale" minLength={3} required />
                  <Button>Record review</Button>
                </div>
              </Form>
            )}
          </section>
        );
      })}
    </div>
  );
}
function Cash() {
  const { c, save, editable } = useCase(),
    [flows, edit] = useState(c.flows);
  return (
    <Form submit={async (f) => save('financial', { flows, financial: Object.fromEntries(new FormData(f)) })}>
      <div className="three">
        {(['credit', 'debit', 'balance'] as const).map((k, i) => (
          <section key={k} className="panel">
            <b>
              {['Credits', 'Debits', 'Closing balance'][i]} · ৳{' '}
              {money(i === 2 ? flows.at(-1)?.balance || 0 : sum(flows.map((f) => f[k])))}
            </b>
            <Bars
              values={flows.slice(-36).map((f) => Math.abs(f[k]))}
              colors={['var(--teal)', '#203b61', 'var(--amber)'].slice(i, i + 1)}
              titles={flows.slice(-36).map((f) => f.month)}
            />
          </section>
        ))}
      </div>
      <div className="aside">
        <section className="panel stack scroll">
          <div className="spread">
            <h2>Statement periods · ৳</h2>
            {editable && (
              <Button
                type="button"
                onClick={() => edit([...flows, { month: '', credit: 0, debit: 0, balance: 0 }])}
              >
                + Add period
              </Button>
            )}
          </div>
          <table className="dense">
            <thead>
              <tr>
                {['Date or month', 'Credit', 'Debit', 'Balance', ''].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {flows.map((row, i) => (
                <tr key={i}>
                  {(Object.keys(row) as (keyof Flow)[]).map((k) => (
                    <td key={k}>
                      <input
                        aria-label={k}
                        disabled={!editable}
                        required
                        type={k === 'month' ? 'text' : 'number'}
                        step="any"
                        value={row[k]}
                        onChange={(e) =>
                          edit(
                            flows.map((r, j) =>
                              i === j
                                ? { ...r, [k]: k === 'month' ? e.target.value : Number(e.target.value) }
                                : r,
                            ),
                          )
                        }
                      />
                    </td>
                  ))}
                  <td>
                    {editable && (
                      <button type="button" onClick={() => edit(flows.filter((_, j) => j !== i))}>
                        ×
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel stack">
          <h2>Financial inputs</h2>
          <Field label="ICRRS grade from bank assessment">
            <select name="icrrs" disabled={!editable} defaultValue={c.financial.icrrs || 0}>
              <option value="0">Not entered</option>
              {grades.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </Field>
          {Object.entries(financialNames).map(([key, title]) => (
            <Field label={title} key={key}>
              <input
                type="number"
                step="any"
                name={key}
                required
                readOnly={!editable}
                defaultValue={c.financial[key]}
              />
            </Field>
          ))}
          {editable && <Button variant="primary">Save financial inputs</Button>}
        </section>
      </div>
    </Form>
  );
}
function Scorecard() {
  const { c } = useCase();
  return (
    <div className="stack">
      <div className="two">
        <Factors />
        <div className="panel stack">
          <h2>Policy version {c.rules.version}</h2>
          <p>
            Risk equals 100 minus the weighted scores. A missing collateral input contributes zero.
            Authenticity below {c.rules.threshold} sets a minimum risk of 71.
          </p>
          <p>
            Block approval for {c.rules.reject.join(', ') || 'no selected classes'}. Refer{' '}
            {c.rules.refer.join(', ') || 'no selected classes'} to committee. Refresh CIB after{' '}
            {c.rules.maxAge} days.
          </p>
          <b>{summary(c)}</b>
          {c.sampleScores && (
            <small>
              Training case · the overview uses example scores. The table below recalculates from the party
              inputs.
            </small>
          )}
        </div>
      </div>
      {c.partyScores.map((s, i) => (
        <section className="panel stack scroll" key={i}>
          <h2>
            {c.parties[i].name} · {s.score} / 100
          </h2>
          <table className="dense">
            <thead>
              <tr>
                <th>Credit performance</th>
                <th>Input</th>
                <th>Full ≤</th>
                <th>Partial ≤</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {c.rules.parameters.map(([name, lo, hi, max], j) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{money(s.values[j])}</td>
                  <td>{lo}</td>
                  <td>{hi}</td>
                  <td>
                    {s.points[j]} / {max}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            {Object.entries(c.rules.weights)
              .map(([k, v]) => k + ' ' + v + '%')
              .join(' · ')}
          </small>
        </section>
      ))}
    </div>
  );
}
function Decision() {
  const { c, save, closed } = useCase(),
    { allowed, me } = useBank(),
    maker = allowed('recommend');
  const decision = allowed('approve') && c.stage === 'With checker' && !!c.recommendation;
  const blocked =
    c.blocked || c.referral || c.risk == null || !!c.missing.length || c.flags.some((f) => !f.review);
  return (
    <div className="aside">
      <section className="panel stack">
        <div className="spread">
          <h2>Credit decision · shadow mode</h2>
          {allowed('export') && (me.permissions.export === 'full' || c.maker === me.id) && (
            <Button
              onClick={async () =>
                download(
                  c.ref + '-review.json',
                  JSON.stringify(await api('report/' + c.ref, {}), null, 2),
                  'application/json',
                )
              }
            >
              Export review
            </Button>
          )}
        </div>
        <b>{summary(c)}</b>
        <div>
          {c.missing.length > 0 && <p>Missing · {c.missing.join(', ')}</p>}
          <p>{c.flags.filter((f) => !f.review).length} signals awaiting review</p>
        </div>
        <div className="soft">
          Maker · {c.maker}
          <br />
          Case amount · ৳ {money(c.amount)}
          <br />
          Policy v{c.rules.version} · no outbound write-back
        </div>
        {c.recommendation && (
          <p>
            Recommended by {c.recommendation.by} · {c.recommendation.state} · {c.recommendation.reason}
          </p>
        )}
        {closed ? (
          <Tag>{c.stage}</Tag>
        ) : maker || decision ? (
          <Form
            submit={async (form) => {
              const values = Object.fromEntries(new FormData(form));
              if (!maker && !confirm('Record ' + values.state + ' for ' + c.ref + '?')) return;
              await save(maker ? 'recommend' : 'decision', values);
            }}
          >
            <Field label={maker ? 'Recommendation' : 'Checker decision · limit ৳ ' + money(me.limit)}>
              <select name="state" required defaultValue="">
                <option value="">Choose an outcome</option>
                {['Approve', 'Reject', 'Escalate', ...(maker ? [] : ['Return'])].map((k) => (
                  <option
                    key={k}
                    disabled={
                      !maker &&
                      ((k === 'Approve' && blocked) ||
                        (['Approve', 'Reject'].includes(k) && me.limit < c.amount))
                    }
                  >
                    {k}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reason">
              <textarea name="reason" minLength={3} maxLength={256} required />
            </Field>
            <Button variant="primary">{maker ? 'Send to checker' : 'Record decision'}</Button>
          </Form>
        ) : (
          <p>Waiting for a maker recommendation and an independent checker.</p>
        )}
      </section>
      <Timeline />
    </div>
  );
}
export function Audit({ reference = '' }: { reference?: string }) {
  const [rows, reload] = useLoad<
    { id: number; at: number; actor: string; ref: string; event: string; hash: string }[]
  >('audit?ref=' + encodeURIComponent(reference));
  const { allowed } = useBank();
  return (
    <div className="panel stack scroll">
      <div className="spread">
        <h2>Audit log · {reference || 'Workspace'}</h2>
        <div className="row">
          <Button onClick={reload}>Refresh</Button>
          {rows && allowed('export') && (
            <Button
              onClick={() =>
                csv('audit.csv', [
                  ['ID', 'Time', 'Staff', 'Case', 'Event', 'Hash'],
                  ...rows.map((r) => [r.id, when(r.at), r.actor, r.ref || '', r.event, r.hash]),
                ])
              }
            >
              Export
            </Button>
          )}
        </div>
      </div>
      <table>
        <thead>
          <tr>
            {['Time', 'Actor', 'Reference', 'Event', 'Hash'].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows?.map((r) => (
            <tr key={r.id}>
              <td>{when(r.at)}</td>
              <td>{r.actor}</td>
              <td>{r.ref}</td>
              <td>{r.event}</td>
              <td>
                <code title={r.hash}>{r.hash.slice(0, 16)}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function RequestLink() {
  const { c, save, jump } = useCase(),
    { notify } = useBank(),
    [link, set] = useState('');
  return (
    <Modal title="Request documents" close={() => jump('documents')}>
      {link ? (
        <>
          <p>
            Share the private link with the applicant through your approved channel. It expires in 24 hours or
            after one upload.
          </p>
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              notify('Copied private link');
            }}
          >
            Copy private link
          </Button>
        </>
      ) : (
        <Form
          submit={async (f) => {
            await save('request', { reason: new FormData(f).get('reason') });
            set(await api<string>('request-link?ref=' + c.ref, {}));
          }}
        >
          <Field label="Items requested">
            <textarea
              name="reason"
              required
              minLength={3}
              maxLength={256}
              defaultValue={c.missing.join(', ')}
            />
          </Field>
          <Button variant="primary">Create one-time link</Button>
        </Form>
      )}
    </Modal>
  );
}
export function Case() {
  const { route, allowed, notify } = useBank(),
    { reload, pick } = useDesk();
  const [c, refresh] = useLoad<Detail>('cases/' + encodeURIComponent(route[1] || ''));
  if (!c)
    return (
      <div className="panel">
        Opening case…{' '}
        <a className="link" href="#cases">
          Return to cases
        </a>
      </div>
    );
  const tab = route[2] || 'overview',
    jump = (t: string) => go('case/' + c.ref + '/' + t),
    closed = ['Rejected', 'Approved'].includes(c.stage),
    editable = allowed('edit') && !closed;
  const save = async (operation: string, data: object) => {
    await api('cases/' + c.ref + '/' + operation, { revision: c.revision, ...data });
    refresh();
    reload();
    notify('Saved · ' + c.ref);
  };
  const access = !!c.documents,
    counts = access
      ? [
          null,
          c.documents.length,
          c.parties.length,
          null,
          c.documents.filter((d) => d.kind === 'Bank statement').length,
          c.flags.length,
        ]
      : [];
  const credits = c.flows?.slice(-12).map((f) => f.credit) || [];
  return (
    <CaseContext.Provider value={{ c, save, jump, closed, editable }}>
      <div className="stack">
        <header className="panel flush">
          <div className="case-head">
            <div className="grow">
              <a className="muted" href="#cases">
                Cases / {c.ref}
              </a>
              <div className="row wrap">
                <h1>{c.name}</h1>
                <Stage value={c.stage} />
              </div>
              <p>
                {c.legal} · {c.product} · ৳ {money(c.amount)} · Branch {c.branch} · {date(c.created)} ·{' '}
                {c.origin} · Shadow mode
              </p>
            </div>
            {access && (
              <div className="case-meters">
                {['Authenticity', 'CIB score', 'Cash flow', 'Risk grade'].map((k, i) => (
                  <div key={k}>
                    <h4>{k}</h4>
                    <div className="row">
                      <b>{[c.auth, c.cib, c.cash, c.grade][i] ?? '—'}</b>
                      {i === 0 ? (
                        <Ring pct={c.auth ?? 0} color={ink(c.auth ?? 0)} />
                      ) : i === 1 ? (
                        <Bullet value={c.cib ?? 0} target={60} max={100} />
                      ) : i === 2 && Math.max(...credits) > 0 ? (
                        <SparkBars values={credits} width={60} color="var(--teal)" />
                      ) : i === 3 ? (
                        <Meter value={c.risk ?? 0} color={ink(100 - (c.risk ?? 0))} />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="row wrap">
              {!closed && allowed('start') && (
                <Button onClick={() => pick('attach/' + c.ref)}>+ Files</Button>
              )}
              {!closed && allowed('request') && (
                <Button onClick={() => jump('request')}>Request documents</Button>
              )}
              {access && (
                <Button variant="primary" onClick={() => jump('decision')}>
                  {closed ? 'Decision' : 'Decide'}
                </Button>
              )}
            </div>
          </div>
          {access && (
            <CaseTabs
              value={tab}
              onChange={jump}
              items={tabs
                .map((label, i) => ({
                  label,
                  id: keys[i],
                  count: counts[i] ?? undefined,
                  flag: i === 5 && !!c.flags.length,
                }))
                .filter((t) => t.id !== 'audit' || allowed('audit'))}
            />
          )}
        </header>
        {access ? (
          tab === 'documents' ? (
            <Docs />
          ) : tab === 'cib' ? (
            <Cib />
          ) : tab === 'cash' ? (
            <Cash />
          ) : tab === 'scorecard' ? (
            <Scorecard />
          ) : tab === 'forensics' ? (
            <Forensics />
          ) : tab === 'decision' ? (
            <Decision />
          ) : tab === 'audit' && allowed('audit') ? (
            <Audit reference={c.ref} />
          ) : (
            <Home />
          )
        ) : (
          <div className="panel stack">
            <b>Required documents</b>
            {c.missing.join(', ') || 'All present'}
            {c.requests.map((r) => (
              <p key={r.at}>
                {when(r.at)} · {r.reason}
              </p>
            ))}
          </div>
        )}
        {tab === 'request' && allowed('request') && !closed && <RequestLink />}
      </div>
    </CaseContext.Provider>
  );
}
