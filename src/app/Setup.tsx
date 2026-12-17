import { useState, useRef } from 'react';
import { Button, Header, Field, Tag, api, csv, go, when, download, Modal, useBank, useLoad } from './ui';
import { type Product, type Check, useDesk, codes, sum, palette } from './model';
import { type Rules } from './caseData';
import { Meter } from './Queue';
import './setup.css';

type Template = { issuer: string; marker: string; formats: string; samples: number };
type Registry = { version: number; sources: Record<string, string>; templates: Template[] };
type Config = {
  conditions: string[];
  products: Record<string, Product>;
  rules: Rules;
  corporate: Rules;
  verify: Registry;
  versions: { id: number; by: string; key: string; version: number; at: number }[];
  health: { at?: number; checks?: Record<string, string> };
};
type Props = { config: Config; save: (path: string, payload: unknown) => Promise<void>; reload: () => void };
function History({ config, name }: { config: Config; name: string }) {
  const versions = config.versions.filter((v) => v.key === name);
  return (
    <div className="panel stack">
      <h2>Version history</h2>
      {!versions.length && <span>Initial illustrative template</span>}
      {versions.map((v) => (
        <button
          className="spread small"
          key={v.id}
          title="Download previous settings"
          onClick={async () =>
            download(
              'prior-' + v.id + '.json',
              JSON.stringify(await api('config/history/' + v.id), null, 2),
              'application/json',
            )
          }
        >
          <b>v{v.version}</b> {when(v.at)} · {v.by} ↓
        </button>
      ))}
    </div>
  );
}
function Sheet({ apply }: { apply: (rows: string[][]) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        type="file"
        hidden
        ref={picker}
        accept=".csv,.xlsx"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = '';
          const data = new FormData();
          data.set('file', file);
          const rows = await api<string[][]>('sheet', data);
          if (!rows.length) throw Error('Empty sheet');
          apply(rows);
        }}
      />
      <Button variant="ghost" onClick={() => picker.current?.click()}>
        Import CSV / XLSX
      </Button>
    </>
  );
}
function Products({ config, save }: Props) {
  const { types } = useDesk(),
    [p, set] = useState(Object.values(config.products)[0]),
    [isNew, create] = useState(false);
  const change = (i: number, changes: Partial<Check>) =>
    set({ ...p, checklist: p.checklist.map((r, j) => (i === j ? { ...r, ...changes } : r)) });
  const cols = ['Document', 'Party', 'Required when', 'Verify with', 'Checks', 'Max age (days)', 'Enabled'];
  return (
    <>
      <Header
        title="Products and document checklists"
        path="Setup · Products"
        status={<Tag tone="blue">Step 3 of 6</Tag>}
      >
        <Button
          variant="ghost"
          onClick={() =>
            csv('checklist.csv', [
              cols,
              ...p.checklist.map((r) => [
                r.kind,
                r.party,
                r.condition,
                r.source,
                r.checks,
                r.days,
                String(r.enabled),
              ]),
            ])
          }
        >
          Export template
        </Button>
        <Sheet
          apply={(rows) => {
            if (!rows[0].length || rows[0][0] !== cols[0])
              throw Error('Use the checklist export as a template');
            set({
              ...p,
              checklist: rows
                .slice(1)
                .map(([kind, party, condition, source, checks, days, enabled]) => ({
                  kind,
                  party,
                  condition,
                  source,
                  checks,
                  days: +days,
                  enabled: /true|yes|1|on/i.test(enabled),
                })),
            });
          }}
        />
        <Button
          variant="primary"
          onClick={async () => {
            if (isNew && Object.hasOwn(config.products, p.name)) throw Error('Choose a new product name');
            await save('products', p);
            set({ ...p, version: (p.version || 0) + 1 });
            create(false);
          }}
        >
          Save checklist
        </Button>
      </Header>
      <div className="wide">
        <aside className="stack">
          <div className="panel flush">
            <div className="inset spread">
              <h2>Products</h2>
              <button
                onClick={() => {
                  create(true);
                  set({ ...p, name: '', version: 0 });
                }}
              >
                + New
              </button>
            </div>
            {Object.values(config.products).map((r) => (
              <button
                key={r.name}
                onClick={() => {
                  create(false);
                  set(r);
                }}
                className={'party ' + (r.name === p.name ? 'selected' : '')}
              >
                <b>{r.name}</b>
                <br />
                <small>
                  {r.checklist.filter((c) => c.enabled).length} documents ·{' '}
                  {r.name.startsWith('Corporate') ? 'Corporate' : 'SME/CD'}
                </small>
              </button>
            ))}
          </div>
          <section className="panel stack">
            <b>Template source</b>
            <p>
              Illustrative checklist. Credit policy should verify every requirement. Changes apply to new
              cases.
            </p>
          </section>
          <History name={p.name} config={config} />
        </aside>
        <div className="panel flush stack">
          <div className="spread inset">
            {isNew ? (
              <Field label="New product name">
                <input value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
              </Field>
            ) : (
              <h2>{p.name}</h2>
            )}
            <small>v{p.version || 0} · Maker + checker</small>
          </div>
          <div className="four inset">
            {(['minimum', 'maximum', 'tenor', 'cover'] as const).map((k, i) => (
              <Field label={['Minimum ৳', 'Maximum ৳', 'Tenor · months', 'Cover multiple'][i]} key={k}>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={p[k]}
                  onChange={(e) => set({ ...p, [k]: +e.target.value })}
                />
              </Field>
            ))}
          </div>
          <div className="scroll">
            <table className="policy">
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.checklist.map((r, i) => (
                  <tr key={i}>
                    {(['kind', 'party', 'condition', 'source', 'checks', 'days', 'enabled'] as const).map(
                      (k) => (
                        <td key={k}>
                          {k === 'enabled' ? (
                            <input
                              type="checkbox"
                              aria-label={r.kind + ' enabled'}
                              checked={r.enabled}
                              onChange={(e) => change(i, { enabled: e.target.checked })}
                            />
                          ) : k === 'condition' || k === 'kind' ? (
                            <select
                              aria-label={r.kind + ' ' + k}
                              value={r[k]}
                              onChange={(e) => change(i, { [k]: e.target.value })}
                            >
                              {(k === 'kind' ? types : config.conditions).map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={k === 'days' ? 'number' : 'text'}
                              aria-label={r.kind + ' ' + k}
                              title={String(r[k])}
                              value={r[k]}
                              onChange={(e) =>
                                change(i, { [k]: k === 'days' ? +e.target.value : e.target.value })
                              }
                            />
                          )}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="inset spread">
            <small>
              Use a zero age limit to disable expiry. An independent officer records manual checks.
            </small>
            {p.checklist.length < types.length && (
              <Button
                onClick={() =>
                  set({
                    ...p,
                    checklist: [
                      ...p.checklist,
                      {
                        kind: types.find((k) => !p.checklist.some((r) => r.kind === k))!,
                        days: 0,
                        party: 'Applicant',
                        condition: 'Optional',
                        source: 'Manual',
                        checks: '',
                        enabled: true,
                      },
                    ],
                  })
                }
              >
                + Document
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
function RulesView({ config, save }: Props) {
  const [profile, choose] = useState('SME'),
    [r, set] = useState(config.rules),
    [result, show] = useState<Record<string, number>>();
  const change = (patch: Partial<Rules>) => {
    set({ ...r, ...patch });
    show(undefined);
  };
  const total = sum(Object.values(r.weights));
  const path = 'rules?profile=' + profile;
  return (
    <>
      <Header
        title="CIB scorecard"
        path="Setup · Scorecards & rules"
        status={
          <Tag>
            {profile} · v{r.version} draft
          </Tag>
        }
      >
        <select
          aria-label="Profile"
          value={profile}
          onChange={(e) => {
            choose(e.target.value);
            set(e.target.value === 'SME' ? config.rules : config.corporate);
            show(undefined);
          }}
        >
          <option>SME</option>
          <option>Corporate</option>
        </select>
        <Button onClick={async () => show(await api('config/' + path + '&test=true', r))}>
          Back-test on 20 cases
        </Button>
        <Button
          variant="primary"
          disabled={total !== 100}
          onClick={async () => {
            await save(path, r);
            set({ ...r, version: r.version + 1 });
          }}
        >
          Publish v{r.version + 1}
        </Button>
      </Header>
      <div className="stack">
        <section className="panel">
          <div className="spread">
            <h2>Category weights</h2>
            <span className={total !== 100 ? 'error' : 'good'}>Must total 100 · {total}</span>
          </div>
          <div className="distribution">
            {Object.entries(r.weights).map(([k, v], i) => (
              <span key={k} style={{ background: palette[i], flex: v }} />
            ))}
          </div>
          <div className="spread">
            {Object.entries(r.weights).map(([k, v], i) => (
              <label className="row weight" key={k}>
                <i className="dot" style={{ background: palette[i] }} />
                {k}
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={v}
                  onChange={(e) => change({ weights: { ...r.weights, [k]: +e.target.value } })}
                />
              </label>
            ))}
          </div>
        </section>
        <div className="aside">
          <div className="stack">
            <section className="panel flush scroll">
              <div className="inset spread">
                <h2>Credit performance</h2>
                <Button
                  onClick={() => change({ parameters: [...r.parameters, ['New parameter', 0, 1, 5, 2]] })}
                >
                  + Add parameter
                </Button>
              </div>
              <table className="policy">
                <thead>
                  <tr>
                    {['Parameter', 'Full ≤', 'Partial ≤', 'Full pts', 'Partial pts', ''].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.parameters.map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => (
                        <td key={j}>
                          <input
                            aria-label={row[0] + ' ' + j}
                            type={j ? 'number' : 'text'}
                            value={v}
                            readOnly={!j && i < 7}
                            onChange={(e) => {
                              const params = structuredClone(r.parameters);
                              params[i][j] = j ? +e.target.value : e.target.value;
                              change({ parameters: params });
                            }}
                          />
                        </td>
                      ))}
                      <td>
                        {i >= 7 && (
                          <button
                            onClick={() => change({ parameters: r.parameters.filter((_, n) => i !== n) })}
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="inset small">
                Values above the partial limit earn zero. Classification starts at zero for UC, one for SMA
                and two for SS.
              </p>
            </section>
            <section className="panel stack">
              <h2>Primary thresholds</h2>
              <div className="two">
                {(['threshold', 'maxAge'] as const).map((k) => (
                  <Field
                    key={k}
                    label={k === 'threshold' ? 'Refer if authenticity below' : 'Maximum CIB age · days'}
                  >
                    <input type="number" value={r[k]} onChange={(e) => change({ [k]: +e.target.value })} />
                  </Field>
                ))}
              </div>
              {(['reject', 'refer'] as const).map((k) => (
                <div className="spread" key={k}>
                  <b>{k === 'reject' ? 'Block approval' : 'Refer to committee'}</b>
                  <div className="row wrap">
                    {codes.map((code) => (
                      <label key={code}>
                        <input
                          type="checkbox"
                          checked={r[k].includes(code)}
                          onChange={(e) =>
                            change({
                              [k]: e.target.checked ? [...r[k], code] : r[k].filter((x) => x !== code),
                            })
                          }
                        />
                        {code}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <small>
                Stay orders require escalation. Forced loans create a review flag. Stale reports block
                approval.
              </small>
            </section>
          </div>
          <aside className="stack">
            <section className="panel stack">
              <h2>Score bands</h2>
              <div className="distribution">
                {[r.bands[0], r.bands[1] - r.bands[0], r.bands[2] - r.bands[1], 100 - r.bands[2]].map(
                  (v, i) => (
                    <span
                      key={i}
                      style={{
                        background: ['var(--red)', 'var(--la-orange)', 'var(--teal)', 'var(--green)'][i],
                        flex: v,
                      }}
                    />
                  ),
                )}
              </div>
              <div className="three">
                {r.bands.map((n, i) => (
                  <Field key={i} label={['Watch from', 'Accept from', 'Excellent from'][i]}>
                    <input
                      type="number"
                      value={n}
                      onChange={(e) =>
                        change({ bands: r.bands.map((v, j) => (j === i ? +e.target.value : v)) })
                      }
                    />
                  </Field>
                ))}
              </div>
            </section>
            <div className="panel stack">
              <h2>Back-test · last 20 decided cases</h2>
              {result ? (
                Object.entries(result).map(([k, n]) => (
                  <div className="spread" key={k}>
                    {k}
                    <Meter value={(100 * n) / (sum(Object.values(result)) || 1)} />
                    {n} / {sum(Object.values(result))}
                  </div>
                ))
              ) : (
                <p>Run the comparison after changing a rule.</p>
              )}
              <small>
                Compares threshold checks and the lowest score band with past decisions. Cases stay unchanged.
              </small>
            </div>
            <History name={profile} config={config} />
          </aside>
        </div>
      </div>
    </>
  );
}
function Verify({ config, save, reload }: Props) {
  const { info } = useBank(),
    [r, set] = useState(config.verify);
  const cols = ['issuer', 'formats', 'marker', 'samples'] as const;
  return (
    <>
      <Header
        title="Verification sources and models"
        path="Setup · Verification"
        status={<Tag tone="blue">Step 5 of 6</Tag>}
      >
        <Button
          onClick={async () => {
            await api('config/health', {});
            reload();
          }}
        >
          Run health check
        </Button>
        <Button
          variant="primary"
          onClick={async () => {
            await save('verify', r);
            set({ ...r, version: r.version + 1 });
          }}
        >
          Save
        </Button>
      </Header>
      <div className="aside">
        <div className="stack">
          <section className="panel flush scroll">
            <div className="spread inset">
              <h2>Verification sources</h2>
              <span>Issuer checks require independent evidence</span>
            </div>
            <table className="dense">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Checks</th>
                  <th>Method</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.sources).map(([k, v], i) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>
                      {
                        [
                          'Name, date of birth, photo',
                          'TIN, name, year',
                          'DVS code and accounts',
                          'Digital signature, directors',
                          'Bank pull against file',
                          'QR, khatian',
                          'Printed QR code',
                          'Number, holder, expiry',
                        ][i]
                      }
                    </td>
                    <td>
                      <select
                        value={v}
                        aria-label={k}
                        onChange={(e) => set({ ...r, sources: { ...r.sources, [k]: e.target.value } })}
                      >
                        <option>Manual</option>
                        <option>Off</option>
                        {k === 'Statement QR' && <option>Local QR</option>}
                      </select>
                    </td>
                    <td>
                      <Tag tone={v === 'Off' ? 'neutral' : v === 'Manual' ? 'amber' : 'blue'}>
                        {v === 'Local QR' ? 'Detection only' : v}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel flush scroll">
            <div className="spread inset">
              <h2>Statement issuer templates</h2>
              <div className="row">
                <Button
                  onClick={() =>
                    set({
                      ...r,
                      templates: [...r.templates, { issuer: '', formats: 'PDF', marker: '', samples: 0 }],
                    })
                  }
                >
                  Add bank
                </Button>
                <Button
                  onClick={() =>
                    csv('registry.csv', [[...cols], ...r.templates.map((t) => cols.map((k) => t[k]))])
                  }
                >
                  Export
                </Button>
                <Sheet
                  apply={(rows) => {
                    if (rows[0].join(',') !== cols.join(','))
                      throw Error('Use the registry export as the template');
                    set({
                      ...r,
                      templates: rows
                        .slice(1)
                        .map(([issuer, formats, marker, samples]) => ({
                          issuer,
                          formats,
                          marker,
                          samples: +samples,
                        })),
                    });
                  }}
                />
              </div>
            </div>
            <table className="policy">
              <thead>
                <tr>
                  {[...cols, 'Status', ''].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.templates.map((t, i) => (
                  <tr key={i}>
                    {cols.map((k) => (
                      <td key={k}>
                        <input
                          aria-label={k}
                          type={k === 'samples' ? 'number' : 'text'}
                          value={t[k]}
                          onChange={(e) =>
                            set({
                              ...r,
                              templates: r.templates.map((x, j) =>
                                j === i
                                  ? { ...x, [k]: k === 'samples' ? +e.target.value : e.target.value }
                                  : x,
                              ),
                            })
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <Tag tone={t.samples >= 5 ? 'green' : 'amber'}>
                        {t.samples >= 5 ? 'Ready' : 'Needs ' + (5 - t.samples) + ' more'}
                      </Tag>
                    </td>
                    <td>
                      <button onClick={() => set({ ...r, templates: r.templates.filter((_, j) => i !== j) })}>
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="inset small">
              Record genuine sample counts. After five examples, matching statements are checked for the
              expected text marker.
            </p>
          </section>
        </div>
        <aside className="stack">
          <section className="panel stack">
            <h2>Engines on this server</h2>
            {Object.entries(config.health.checks || {}).map(([k, v]) => (
              <div key={k} className="spread">
                <b>{k}</b>
                <code>{v}</code>
              </div>
            ))}
            <small>
              {config.health.at ? when(config.health.at) : 'Run a health check to inspect local engines.'}
            </small>
          </section>
          <section className="panel stack">
            <h2>Data residency and safety</h2>
            {[
              ['Processing', info.location],
              ['Offshore model APIs', 'Off · locked'],
              ['Unrecognized files', 'Manual review'],
              ['Issuer integrations', 'Manual checks'],
              ['Outbound decisions', 'Held in shadow mode'],
            ].map(([k, v]) => (
              <div key={k} className="spread">
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </section>
          <History name="Verification" config={config} />
        </aside>
      </div>
    </>
  );
}
export function Setup() {
  const [config, reload] = useLoad<Config>('config'),
    { refresh, notify, route } = useBank(),
    desk = useDesk();
  if (!config) return <div className="panel">Loading settings…</div>;
  const props = {
    config,
    reload,
    save: async (path: string, payload: unknown) => {
      await api('config/' + path, payload);
      reload();
      refresh();
      desk.reload();
      notify('Published for new cases');
    },
  };
  return route[0] === 'products' ? (
    <Products {...props} />
  ) : route[0] === 'rules' ? (
    <RulesView {...props} />
  ) : (
    <Verify {...props} />
  );
}
