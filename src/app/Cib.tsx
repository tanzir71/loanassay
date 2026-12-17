import { useState } from 'react';
import { Button, CibClass, Header, Form, Field, Modal, money, KpiCell, Bullet, ClassSquares } from './ui';
import { useCase, type Code, type Party, type Facility, date } from './caseData';
import { codes, classInk, seq, pct, sum } from './model';
import { Bars, Meter } from './Queue';
const worst = (values: string[]) =>
  codes
    .slice()
    .reverse()
    .find((k) => values.includes(k)) || 'UC';
const history = (f: Facility) => [...Array(24).fill(''), ...f.history].slice(-24) as string[];
const counts = (p: Party): Record<string, number> => ({
  npi: p.npi,
  recentNpi: p.recentNpi,
  requests: p.requests,
  rescheduled: p.rescheduled,
  terminated: p.terminated,
  pg: p.pg,
  days: p.days,
  emi: p.emi,
});
const titles: Record<string, string> = {
  npi: 'Highest NPI',
  recentNpi: 'NPI in six months',
  requests: 'Requests · 3 months',
  rescheduled: 'Rescheduled facilities',
  terminated: 'Terminated · 12 months',
  pg: 'Adverse PG facilities',
  days: 'Days past due',
  emi: 'Monthly EMI · ৳ lakh',
};
export function Class({ value }: { value: Code }) {
  return value === 'BLW' ? <code className="error">BLW</code> : <CibClass code={value} />;
}
const blank: Party = {
  name: '',
  type: 'Applicant',
  date: 0,
  code: 'UC',
  stay: false,
  forced: false,
  npi: 0,
  recentNpi: 0,
  requests: 0,
  rescheduled: 0,
  terminated: 0,
  pg: 0,
  days: 0,
  emi: 0,
  vintages: [],
  extra: {},
  facilities: [],
};
function Editor({ index, close }: { index: number; close: () => void }) {
  const { c, save } = useCase(),
    [p, set] = useState(c.parties[index] || { ...blank, name: c.parties.length ? '' : c.name });
  const change = (i: number, data: Partial<Facility>) =>
    set({ ...p, facilities: p.facilities.map((f, j) => (i === j ? { ...f, ...data } : f)) });
  const input = (value: Code, update: (v: Code) => void) => (
    <select aria-label="Classification" value={value} onChange={(e) => update(e.target.value as Code)}>
      {codes.map((k) => (
        <option key={k}>{k}</option>
      ))}
    </select>
  );
  return (
    <Modal title="CIB report · manual review" close={close}>
      <Form
        submit={async (form) => {
          const v = String(new FormData(form).get('vintages'))
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
            .map(Number);
          if (v.length > 12 || v.some((n) => !Number.isFinite(n) || n < 0))
            throw Error('Enter up to 12 outstanding amounts in lakh');
          const parties = c.parties.slice();
          parties[index] = { ...p, vintages: v };
          await save('cib', { parties });
          close();
        }}
      >
        <div className="four">
          <Field label="Role">
            <input required value={p.type} onChange={(e) => set({ ...p, type: e.target.value })} />
          </Field>
          <Field label="Party">
            <input required value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
          </Field>
          <Field label="Report date">
            <input
              type="date"
              required
              max={date(Date.now() / 1000)}
              value={date(p.date)}
              onChange={(e) => set({ ...p, date: Date.parse(e.target.value) / 1000 || 0 })}
            />
          </Field>
          <Field label="Classification">{input(p.code, (code) => set({ ...p, code }))}</Field>
          {Object.entries(counts(p)).map(([key, v]) => (
            <Field key={key} label={titles[key]}>
              <input
                type="number"
                step={key === 'emi' ? 'any' : 1}
                min={0}
                value={v}
                onChange={(e) => set({ ...p, [key]: +e.target.value })}
              />
            </Field>
          ))}
          {c.rules.parameters.slice(7).map(([key]) => (
            <Field label={key} key={key}>
              <input
                type="number"
                step="any"
                value={p.extra[key] || 0}
                onChange={(e) => set({ ...p, extra: { ...p.extra, [key]: +e.target.value } })}
              />
            </Field>
          ))}
        </div>
        <div className="row">
          <label>
            <input type="checkbox" checked={p.stay} onChange={(e) => set({ ...p, stay: e.target.checked })} />{' '}
            Stay order
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.forced}
              onChange={(e) => set({ ...p, forced: e.target.checked })}
            />{' '}
            Forced loan
          </label>
        </div>
        <Field label="Outstanding by vintage in lakh · oldest first, comma separated">
          <input name="vintages" defaultValue={p.vintages.join(', ')} />
        </Field>
        <div className="spread">
          <h2>Facilities · ৳ lakh</h2>
          <Button
            type="button"
            onClick={() =>
              set({
                ...p,
                facilities: [
                  ...p.facilities,
                  {
                    kind: 'Long-term · installment',
                    lender: '',
                    limit: 0,
                    outstanding: 0,
                    overdue: 0,
                    code: 'UC',
                    history: [],
                  },
                ],
              })
            }
          >
            + Add facility
          </Button>
        </div>
        {p.facilities.map((f, i) => (
          <div key={i} className="soft stack">
            <div className="three">
              <Field label="Facility type">
                <select value={f.kind} onChange={(e) => change(i, { kind: e.target.value })}>
                  {[
                    'Long-term · installment',
                    'Short-term · CC',
                    'Short-term · OD',
                    'Non-funded · LC',
                    'Guarantee · PG',
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
              <Field label="Lender">
                <input required value={f.lender} onChange={(e) => change(i, { lender: e.target.value })} />
              </Field>
              <Field label="Current">{input(f.code, (code) => change(i, { code }))}</Field>
              {(['limit', 'outstanding', 'overdue'] as const).map((k) => (
                <Field label={k + ' · lakh'} key={k}>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    required
                    value={f[k]}
                    onChange={(e) => change(i, { [k]: +e.target.value })}
                  />
                </Field>
              ))}
            </div>
            <Field label="Last 24 classifications · comma separated, oldest first">
              <input
                value={f.history.join(',')}
                onChange={(e) =>
                  change(i, {
                    history: e.target.value
                      .toUpperCase()
                      .split(',')
                      .map((s) => s.trim()),
                  })
                }
              />
            </Field>
            <button
              type="button"
              className="error"
              onClick={() => set({ ...p, facilities: p.facilities.filter((_, j) => i !== j) })}
            >
              Remove facility
            </button>
          </div>
        ))}
        <div className="spread">
          {index < c.parties.length && (
            <Button
              type="button"
              variant="danger"
              onClick={async () => {
                if (confirm('Remove this party from the report?')) {
                  await save('cib', { parties: c.parties.filter((_, j) => j !== index) });
                  close();
                }
              }}
            >
              Remove party
            </Button>
          )}
          <Button variant="primary">Save CIB report</Button>
        </div>
      </Form>
    </Modal>
  );
}
export function Cib() {
  const { c, editable } = useCase(),
    [current, select] = useState(0),
    [editing, edit] = useState<number>();
  const p = c.parties[current],
    s = c.partyScores[current],
    facilities = p?.facilities || [],
    lenders = [...new Set(facilities.map((f) => f.lender))];
  const month = (i: number) => {
    const d = new Date(p.date * 1000);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 23 + i);
    return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  };
  const classAt = seq(24).map((i) => worst(facilities.map((f) => history(f)[i])));
  const rate = p ? pct(s.balance, s.limit) : 0;
  return (
    <div className="cib-grid">
      <aside className="stack">
        <section className="panel flush">
          <div className="spread inset">
            <b>CIB reports by party</b>
            <code>{c.parties.length}</code>
          </div>
          {c.parties.map((r, i) => (
            <button
              className={'party ' + (current === i ? 'selected' : '')}
              key={i}
              onClick={() => select(i)}
            >
              <div className="spread">
                <h4>{r.type}</h4>
                <Class value={c.partyScores[i].worst} />
              </div>
              <b>{r.name}</b>
              <br />
              <small className={Date.now() / 1000 - r.date > c.rules.maxAge * 86400 ? 'error' : ''}>
                {date(r.date) || 'Date required'} ·{' '}
                {r.date ? Math.floor((Date.now() / 1000 - r.date) / 86400) + ' days' : 'Missing'} · score{' '}
                {c.partyScores[i].score}
              </small>
            </button>
          ))}
          {editable && (
            <div className="row inset">
              <Button onClick={() => edit(c.parties.length)}>+ Add party</Button>
              {p && <Button onClick={() => edit(current)}>Edit report</Button>}
            </div>
          )}
        </section>
        {p && (
          <>
            <div className="panel">
              <b>Vintages · {p.type}</b>
              {p.vintages.length ? (
                <>
                  <Bars
                    values={p.vintages}
                    colors={p.vintages.map((_, i) => (i === p.vintages.length - 1 ? '#ed975a' : '#203b61'))}
                  />
                  <code>{p.vintages.join(' → ')} lakh</code>
                </>
              ) : (
                <p>No earlier balances</p>
              )}
            </div>
            <div className="panel stack tight">
              <b>CIB flags</b>
              {Object.entries({ 'Forced loan': +p.forced, 'Stay order': +p.stay, ...counts(p) }).map(
                ([k, v]) => (
                  <div key={k} className="spread">
                    <span>
                      <i className="dot" style={{ background: v ? 'var(--la-orange)' : 'var(--green)' }} />
                      {titles[k] || k}
                    </span>
                    <code>{v}</code>
                  </div>
                ),
              )}
            </div>
          </>
        )}
      </aside>
      {p ? (
        <div className="stack">
          <div className="tiles smalltiles">
            <KpiCell
              label="Outstanding · limit"
              value={'৳ ' + money(s.balance) + ' lakh'}
              viz={<Bullet width={110} value={Math.min(rate, 100)} target={100} max={100} />}
              delta={rate + '% used · ' + facilities.length + ' live'}
            />
            <KpiCell
              label="Overdue"
              value={'৳ ' + money(s.overdue) + ' lakh'}
              viz={<Bullet width={110} value={Math.min(120, p.days)} target={90} max={120} />}
              delta={p.days + ' days'}
            />
            <KpiCell
              label="Worst status · 24 m"
              value={<Class value={worst([...classAt, s.worst])} />}
              viz={
                <div className="ticks">
                  {classAt.map((v, i) => (
                    <i key={i} style={{ background: v === 'UC' ? '#c9d2df' : classInk[codes.indexOf(v)] }} />
                  ))}
                </div>
              }
              delta={classAt.filter((x) => x !== 'UC').length + ' adverse months'}
            />
            <KpiCell
              label="Lenders reporting"
              value={lenders.length}
              viz={<ClassSquares colors={lenders.slice(0, 10).map(() => 'var(--navy)')} />}
              delta={facilities.length + ' contracts'}
            />
            <KpiCell
              label="EMI · monthly"
              value={'৳ ' + p.emi + ' lakh'}
              viz={
                <Bullet
                  width={110}
                  target={40}
                  max={100}
                  value={Math.min(
                    100,
                    pct(p.emi * 100000, sum(c.flows.map((r) => r.credit)) / (c.flows.length || 1)),
                  )}
                />
              }
              delta="Against avg credits"
            />
            <KpiCell
              label="Requests · 3 m"
              value={p.requests}
              viz={<Bullet width={110} value={Math.min(p.requests, 10)} target={5} max={10} />}
              delta={'Party score · ' + s.score}
            />
          </div>
          <section className="panel flush scroll">
            <div className="inset spread">
              <b>Liability status · {p.type}</b>
              <code>৳ lakh</code>
            </div>
            <table className="dense">
              <thead>
                <tr>
                  {[
                    'Facility type',
                    'Lender',
                    'Limit',
                    'Outstanding',
                    'Utilisation',
                    'Overdue',
                    'Now',
                    'Worst 24 m',
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {facilities.map((f, i) => (
                  <tr key={i}>
                    <td>{f.kind}</td>
                    <td>{f.lender}</td>
                    <td>{f.limit}</td>
                    <td>{f.outstanding}</td>
                    <td>
                      <span className="row">
                        <Meter
                          value={pct(f.outstanding, f.limit)}
                          color={pct(f.outstanding, f.limit) > 90 ? 'var(--red)' : '#203b61'}
                        />
                        {pct(f.outstanding, f.limit)}%
                      </span>
                    </td>
                    <td>{f.overdue}</td>
                    <td>
                      <Class value={f.code} />
                    </td>
                    <td>
                      <Class value={worst([...f.history, f.code])} />
                    </td>
                  </tr>
                ))}
                <tr className="soft">
                  <td>Total</td>
                  <td>{lenders.length}</td>
                  <td>{money(s.limit)}</td>
                  <td>{money(s.balance)}</td>
                  <td>{rate}%</td>
                  <td>{money(s.overdue)}</td>
                  <td>
                    <Class value={s.worst} />
                  </td>
                  <td>
                    <Class value={worst([...classAt, s.worst])} />
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
          <div className="history-grid">
            <div className="panel stack scroll">
              <div className="spread">
                <b>24-month classification history</b>
                <code>
                  {month(0)} – {month(23)} · one cell per month
                </code>
              </div>
              {facilities.map((f, i) => (
                <div className="history" key={i}>
                  <small className="cut">
                    {f.kind.split(' · ').at(-1)} · {f.lender}
                  </small>
                  {history(f).map((k, j) => (
                    <i
                      key={j}
                      title={month(j) + ' · ' + (k || 'No report')}
                      style={{
                        background: !k
                          ? 'var(--soft)'
                          : k === 'UC'
                            ? '#cbd4df'
                            : classInk[codes.indexOf(k as Code)],
                      }}
                    />
                  ))}
                </div>
              ))}
              <div className="history">
                <span />
                {seq(8).map((i) => (
                  <code key={i} style={{ gridColumn: 'span 3' }}>
                    {month(i * 3)}
                  </code>
                ))}
              </div>
              <div className="row wrap">
                {codes.slice(0, 5).map((k) => k !== 'BLW' && <CibClass key={k} code={k} showLabel />)}
              </div>
            </div>
            <section className="panel stack">
              <b>Exposure by lender · ৳ lakh</b>
              {lenders.map((l) => {
                const v = sum(facilities.filter((f) => f.lender === l).map((f) => f.outstanding));
                return (
                  <div key={l} className="stack tight">
                    <small>
                      {l} · {money(v)}
                    </small>
                    <Meter value={pct(v, s.balance)} color="#203b61" />
                  </div>
                );
              })}
            </section>
          </div>
        </div>
      ) : (
        <section className="panel">
          <Header title="No CIB reports yet" path="Credit history" />
          <p>Attach a CIB report or ask a maker to enter the report for each party.</p>
        </section>
      )}
      {editing !== undefined && (
        <Editor
          index={editing}
          close={() => {
            select(0);
            edit(undefined);
          }}
        />
      )}
    </div>
  );
}
