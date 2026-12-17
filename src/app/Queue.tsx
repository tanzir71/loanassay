import { Pull } from './Sync';
import { useState } from 'react';
import {
  Modal,
  Button,
  Header,
  Tag,
  api,
  csv,
  download,
  money,
  when,
  go,
  useBank,
  CaseTabs,
  KpiCell,
  Ring,
  SparkBars,
  Bullet,
  SeverityBar,
  ClassSquares,
  RiskGrade,
  CibClass,
} from './ui';
import {
  type Loan,
  type Metric,
  useDesk,
  flagged,
  open,
  review,
  seq,
  sum,
  pct,
  age,
  ink,
  stages,
  palette,
  severity,
  severityInk,
  codes,
  classInk,
} from './model';

const labels = [
  'Open cases',
  'Flagged',
  'Awaiting docs',
  'Median review',
  'CIB below rule',
  'Synced today',
  'Approval rate',
  'Average authenticity',
  'Cases per officer',
  'Rejected',
  'Docs requested again',
  'Portfolio by risk grade',
  'Dead letters',
  'Branch volume',
];
const suggestions = labels.map((label, i) => ({
  label,
  viz: [
    'Trend',
    'Severity',
    'Ring',
    'Bullet',
    'Class',
    'Ring',
    'Ring',
    'Bullet',
    'Trend',
    'Trend',
    'Trend',
    'Severity',
    'Trend',
    'Trend',
  ][i],
}));
const byDay = (rows: Loan[], n = 30, span = 1) =>
  seq(n).map((i) => rows.filter((r) => Math.floor(age(r) / span) === n - i - 1));
export function Bars({
  values,
  colors,
  highlights = [],
  titles = [],
}: {
  values: number[];
  colors: string[];
  highlights?: number[];
  titles?: string[];
}) {
  const max = Math.max(1, ...values);
  return (
    <div className="bars">
      {values.map((v, i) => (
        <span
          key={i}
          title={(titles[i] ?? i + 1) + ' · ' + v}
          style={{ height: (100 * v) / max + '%', background: colors[i % colors.length] }}
        >
          {v > 0 && <i style={{ height: pct(highlights[i] || 0, v) + '%' }} />}
        </span>
      ))}
    </div>
  );
}
function metric(item: Metric, rows: Loan[], dead: number) {
  const active = rows.filter(open),
    flags = active.filter(flagged),
    waiting = active.filter((r) => r.stage === 'Awaiting docs'),
    classes = active.filter((r) => r.worst && r.worst !== 'UC'),
    synced = rows.filter((r) => age(r) === 0 && r.origin === 'LOS'),
    times = rows.flatMap((r) => (r.minutes == null ? [] : [r.minutes])).sort((a, b) => a - b);
  const avg = times.length
    ? Math.round((times[Math.floor(times.length / 2)] + times[Math.floor((times.length - 1) / 2)]) / 2)
    : null;
  const approved = rows.filter((r) => r.stage === 'Approved'),
    rejected = rows.filter((r) => r.stage === 'Rejected'),
    rated = rows.filter((r) => r.auth != null);
  const amounts = severity.map((l) => sum(flags.map((r) => r.levels!.filter((x) => x === l).length)));
  const grade = labels.indexOf(item.label) === 11;
  const per = (k: 'branch' | 'maker') => new Set(rows.map((r) => r[k])).size;
  const custom = rows.filter(
    (r) =>
      (!item.product || r.product === item.product) &&
      (item.filter === 'Amount above'
        ? r.amount > item.limit!
        : item.filter === 'Age over (days)'
          ? age(r) > item.limit!
          : item.filter === 'Risk above'
            ? r.risk !== null && r.risk > item.limit!
            : r.auth != null && r.auth < item.limit!),
  );
  const data: [string | number, string, Loan[], number?][] = [
    [active.length, 'Opened in last 12 weeks', active],
    [
      flags.length,
      amounts
        .slice(0, 3)
        .map((v, i) => v + [' critical', ' high', ' med'][i])
        .join(' · '),
      flags,
    ],
    [
      waiting.length,
      waiting.length
        ? 'Mean age ' + (sum(waiting.map(age)) / waiting.length).toFixed(1) + ' days'
        : 'No cases waiting',
      waiting,
      pct(sum(active.map((r) => r.received)), sum(active.map((r) => r.required))),
    ],
    [avg === null ? '—' : avg + ' min', 'First action · SLA 20 min', rows, avg ?? 0],
    [
      classes.length,
      codes
        .slice(1)
        .map((k) => k + ' ' + classes.filter((r) => r.worst === k).length)
        .filter((v) => !v.endsWith(' 0'))
        .join(' · ') || 'No exceptions',
      classes,
    ],
    [
      synced.length,
      'LOS applications today',
      synced,
      pct(synced.length, rows.filter((r) => age(r) === 0).length),
    ],
    [
      pct(approved.length, approved.length + rejected.length) + '%',
      'Of decided cases',
      approved,
      pct(approved.length, approved.length + rejected.length),
    ],
    [
      rated.length ? Math.round(sum(rated.map((r) => r.auth!)) / rated.length) : '—',
      'Files scored · ' + rated.length,
      rated,
      rated.length ? sum(rated.map((r) => r.auth!)) / rated.length : 0,
    ],
    [(rows.length / (per('maker') || 1)).toFixed(1), per('maker') + ' makers', rows],
    [rejected.length, 'Decided by checker', rejected],
    [rows.filter((r) => r.requests > 1).length, 'Multiple requests', rows.filter((r) => r.requests > 1)],
    [rows.filter((r) => r.grade).length, 'Grades A → E', rows],
    [dead, 'Failed sync jobs', []],
    [rows.length, per('branch') + ' branches', rows],
  ];
  const [value, note, group, percent] = item.filter
    ? [custom.length, item.filter + ' ' + item.limit, custom, pct(custom.length, rows.length)]
    : data[labels.indexOf(item.label)] || data[0];
  const parts = grade
    ? ['A', 'B', 'C', 'D', 'E'].map((g) => rows.filter((r) => r.grade === g).length)
    : item.filter
      ? severity.map((l) => group.filter((r) => r.levels?.includes(l)).length)
      : amounts;
  const trend = byDay(group, 12, 7).map((g) => g.length);
  const viz =
    item.viz === 'Ring' ? (
      <span className="row">
        <Ring pct={percent || 0} color={item.label === labels[5] ? 'var(--green)' : undefined} />
        <small>{percent}%</small>
      </span>
    ) : item.viz === 'Bullet' ? (
      <Bullet
        value={percent || 0}
        target={item.label === labels[3] ? 20 : 60}
        max={Math.max(percent || 0, item.label === labels[3] ? 30 : 100)}
      />
    ) : item.viz === 'Class' ? (
      <ClassSquares colors={classes.slice(0, 7).map((r) => classInk[codes.indexOf(r.worst!)])} />
    ) : item.viz === 'Severity' ? (
      sum(parts) ? (
        <SeverityBar
          parts={parts.map((n, i) => ({ n, color: grade ? [...classInk].reverse()[i] : severityInk[i] }))}
        />
      ) : null
    ) : sum(trend) ? (
      <SparkBars values={trend} />
    ) : null;
  return { value, note, viz };
}
function useLayout() {
  const { me } = useBank(),
    { layouts } = useDesk();
  const own = 'me:' + me.id,
    role = 'role:' + me.role;
  const forScope = (scope: string) =>
    layouts[scope] || (scope === own && layouts[role]) || layouts.all || suggestions.slice(0, 6);
  return { own, forScope };
}
export function Customize({ close }: { close: () => void }) {
  const { own, forScope } = useLayout(),
    { allowed } = useBank(),
    { items, products, roles, reload } = useDesk();
  const [scope, choose] = useState(own),
    [tiles, set] = useState<Metric[]>(forScope(own)),
    [draft, edit] = useState<Metric>({
      label: '',
      filter: 'Authenticity below',
      limit: 60,
      product: '',
      viz: 'Trend',
    });
  const save = async (value: Metric[] | null) => {
    await api('layouts?scope=' + encodeURIComponent(scope), value);
    reload();
    close();
  };
  const move = (i: number, j: number) => {
    if (i === j || j < 0 || j >= tiles.length) return;
    const list = tiles.slice();
    list.splice(j, 0, ...list.splice(i, 1));
    set(list);
  };
  return (
    <Modal title={'Customize metrics · ' + tiles.length + ' of 6 slots'} drawer close={close}>
      <select
        aria-label="Apply to"
        value={scope}
        onChange={(e) => {
          choose(e.target.value);
          set(forScope(e.target.value));
        }}
      >
        <option value={own}>Just me</option>
        {allowed('manage') && (
          <>
            {roles.map((r) => (
              <option key={r} value={'role:' + r}>
                {r}
              </option>
            ))}
            <option value="all">Everyone</option>
          </>
        )}
      </select>
      <h4>On the dashboard · drag to reorder</h4>
      <div className="stack tight">
        {tiles.map((t, i) => (
          <div
            className="soft row compact"
            key={i}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => move(Number(e.dataTransfer.getData('text/plain')), i)}
          >
            <span>⠿</span>
            <span className="mini">{metric(t, items, 0).viz}</span>
            <div className="grow">
              <b>{t.label}</b>
              <br />
              <small>{t.filter || t.viz}</small>
            </div>
            <button aria-label="Move up" disabled={!i} onClick={() => move(i, i - 1)}>
              ↑
            </button>
            <button aria-label="Move down" disabled={i === tiles.length - 1} onClick={() => move(i, i + 1)}>
              ↓
            </button>
            <button className="small" onClick={() => set(tiles.filter((_, j) => i !== j))}>
              Remove
            </button>
          </div>
        ))}
      </div>
      <h4>Add a metric</h4>
      <div className="row wrap tight">
        {suggestions
          .filter((s) => !tiles.some((t) => t.label === s.label))
          .map((s) => (
            <Button key={s.label} disabled={tiles.length === 6} onClick={() => set([...tiles, s])}>
              + {s.label}
            </Button>
          ))}
      </div>
      <div className="soft stack tight">
        <b>Build your own</b>
        <input
          placeholder="Metric title"
          maxLength={28}
          value={draft.label}
          onChange={(e) => edit({ ...draft, label: e.target.value })}
        />
        <div className="row">
          <select
            aria-label="Condition"
            value={draft.filter}
            onChange={(e) => edit({ ...draft, filter: e.target.value })}
          >
            {['Authenticity below', 'Amount above', 'Age over (days)', 'Risk above'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            aria-label="Threshold"
            value={draft.limit}
            onChange={(e) => edit({ ...draft, limit: +e.target.value })}
          />
        </div>
        <select
          aria-label="Product"
          value={draft.product}
          onChange={(e) => edit({ ...draft, product: e.target.value })}
        >
          <option value="">All products</option>
          {Object.keys(products).map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <div className="row">
          <select
            aria-label="Show as"
            value={draft.viz}
            onChange={(e) => edit({ ...draft, viz: e.target.value })}
          >
            {['Trend', 'Ring', 'Bullet', 'Severity'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <Button disabled={tiles.length >= 6 || !draft.label.trim()} onClick={() => set([...tiles, draft])}>
            + Add count
          </Button>
        </div>
      </div>
      <div className="spread">
        <Button onClick={() => save(null)}>Reset to default</Button>
        <Button variant="primary" disabled={!tiles.length} onClick={() => save(tiles)}>
          Save layout
        </Button>
      </div>
    </Modal>
  );
}
export function Stage({ value }: { value: string }) {
  return (
    <Tag
      tone={
        value === 'Approved'
          ? 'green'
          : value === 'Awaiting docs'
            ? 'orange'
            : ['Flagged', 'Rejected'].includes(value)
              ? 'red'
              : value === 'Committee'
                ? 'amber'
                : 'neutral'
      }
    >
      {value}
    </Tag>
  );
}
export function Meter({ value, color }: { value: number; color?: string }) {
  return (
    <span className="la-track">
      <span style={{ background: color || ink(value), width: Math.min(100, Math.max(0, value)) + '%' }} />
    </span>
  );
}
function Graphs({ rows }: { rows: Loan[] }) {
  const days = byDay(rows),
    rated = rows.filter((r) => r.auth != null),
    counts = stages.map((s) => rows.filter((r) => r.stage === s).length);
  return (
    <div className="three charts">
      <section className="panel">
        <div className="spread">
          <b>Intake · last 30 days</b>
          <code>
            {sum(days.flat().map((r) => r.files))} files · {days.flat().filter(flagged).length} flagged
          </code>
        </div>
        <Bars
          values={days.map((d) => sum(d.map((r) => r.files)))}
          highlights={days.map((d) => sum(d.filter(flagged).map((r) => r.files)))}
          colors={['#203b61']}
          titles={seq(30).map((i) => new Date(Date.now() - (29 - i) * 86400000).toLocaleDateString())}
        />
        <small>
          ■ Files received　 <span className="error">■</span> Flagged
        </small>
      </section>
      <section className="panel">
        <div className="spread">
          <b>Authenticity distribution</b>
          <code>{rated.length} rated cases</code>
        </div>
        <Bars
          values={seq(10).map((i) => rated.filter((r) => Math.min(9, Math.floor(r.auth! / 10)) === i).length)}
          colors={seq(10).map((i) => (i < 5 ? 'var(--red)' : i < 7 ? '#e89a62' : '#2c7f8b'))}
          titles={seq(10).map((i) => i * 10 + '–' + (i === 9 ? 100 : i * 10 + 9))}
        />
        <code className="spread">
          <span>0</span> <span>50</span> <span>70</span> <span>100</span>
        </code>
      </section>
      <section className="panel">
        <div className="spread">
          <b>Where cases are</b>
          <code>by stage</code>
        </div>
        <div className="distribution">
          {counts.map((v, i) => v > 0 && <span key={i} style={{ flex: v, background: palette[i] }} />)}
        </div>
        <div className="row wrap">
          {stages.map(
            (s, i) =>
              counts[i] > 0 && (
                <small key={s}>
                  <i className="dot" style={{ background: palette[i] }} />
                  {s}　{counts[i]}
                </small>
              ),
          )}
        </div>
      </section>
    </div>
  );
}
export function Queue() {
  const { allowed, me, route, sample, steps, publicDemo, notify } = useBank(),
    { items, products, customize, search, query, lastPull, dead, system, reload } = useDesk(),
    { own, forScope } = useLayout();
  const [product, productFilter] = useState(''),
    [branch, branchFilter] = useState(''),
    [auth, threshold] = useState(101),
    [days, within] = useState(0),
    [selected, select] = useState<string[]>([]);
  const rows = items.filter(
    (r) =>
      (!product || r.product === product) &&
      (!branch || r.branch === branch) &&
      (auth > 100 || (r.auth != null && r.auth < auth)) &&
      (!days || age(r) < days),
  );
  const groups: Record<string, Loan[]> = {
    mine: rows.filter((r) => r.maker === me.id && open(r)),
    review: rows.filter(review),
    flagged: rows.filter(flagged),
    waiting: rows.filter((r) => r.stage === 'Awaiting docs'),
    all: rows,
  };
  const key = route[0] === 'cases' ? route[1] || 'all' : route[0],
    view = groups[key] || rows;
  const scores = allowed('see'),
    layout = forScope(own);
  const exportRows = async (reports = false) => {
    if (!publicDemo) {
      const refs = view
        .filter(
          (r) =>
            (me.permissions.export === 'full' || r.maker === me.id) &&
            (!selected.length || selected.includes(r.ref)),
        )
        .map((r) => r.ref);
      if (!refs.length) return notify('Select exportable cases in this view.');
      if (reports) {
        const result = await api('manual/reports', { refs });
        download('loanassay-reviews.json', JSON.stringify(result, null, 2), 'application/json');
        return;
      }
      const rows = await api<Record<string, string | number | null>[]>('manual/export', { refs });
      csv('loanassay-sync.csv', [
        Object.keys(rows[0]),
        ...rows.map((r) => Object.values(r).map((v) => v ?? '')),
      ]);
      return;
    }
    csv('cases.csv', [
      [
        'Reference',
        'Business',
        'Product',
        'Amount BDT',
        'Branch',
        'Stage',
        'Received',
        'Authenticity',
        'CIB',
        'Risk',
      ],
      ...view
        .filter(
          (r) =>
            (me.permissions.export === 'full' || r.maker === me.id) &&
            (!selected.length || selected.includes(r.ref)),
        )
        .map((r) => [
          r.ref,
          r.name,
          r.product,
          r.amount,
          r.branch,
          r.stage,
          when(r.created),
          r.auth ?? '',
          r.worst ?? '',
          r.grade ?? '',
        ]),
    ]);
  };
  return (
    <>
      <Header
        title="Cases"
        path="Work"
        status={
          <>
            {!!lastPull && <Tag tone="green">LOS · {when(lastPull)}</Tag>}
            <Tag tone="blue">Shadow mode</Tag>
          </>
        }
      >
        {scores && (
          <Button variant="ghost" onClick={customize}>
            Customize metrics
          </Button>
        )}
        {!publicDemo && allowed('export') && (
          <Button variant="ghost" onClick={() => exportRows(true)}>
            Review JSON
          </Button>
        )}
        {allowed('export') && (
          <Button variant="ghost" onClick={() => exportRows()}>
            Export {selected.length || ''}
          </Button>
        )}
        {allowed('start') && (
          <>
            <Button variant="ghost" onClick={() => go('bulk')}>
              Bulk import
            </Button>
            <Button variant="primary" onClick={() => go('new')}>
              Create case
            </Button>
          </>
        )}
        <Pull />
      </Header>
      <div className="stack">
        {scores && (
          <>
            <div className="tiles">
              {layout.map((t, i) => {
                const { note, value, viz } = metric(t, rows, dead || 0);
                return <KpiCell key={i} label={t.label} value={value} delta={note} viz={viz} />;
              })}
            </div>
            {items.length > 0 && <Graphs rows={rows} />}
          </>
        )}
        <div className="spread filters">
          <CaseTabs
            items={Object.entries(groups).map(([id, g], i) => ({
              id,
              label: ['My queue', 'Needs review', 'Flagged', 'Waiting on applicant', 'All cases'][i],
              count: g.length,
              flag: id === 'flagged',
            }))}
            value={key}
            onChange={(v) => go(v === 'review' || v === 'flagged' ? v : 'cases/' + v)}
          />
          <div className="row wrap">
            <select
              aria-label="Product filter"
              value={product}
              onChange={(e) => productFilter(e.target.value)}
            >
              <option value="">Product · All</option>
              {Object.keys(products).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <select aria-label="Branch filter" value={branch} onChange={(e) => branchFilter(e.target.value)}>
              <option value="">Branch · All</option>
              {[...new Set(items.map((r) => r.branch))].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            {scores && (
              <select
                aria-label="Authenticity filter"
                value={auth}
                onChange={(e) => threshold(+e.target.value)}
              >
                <option value={101}>Authenticity</option>
                {[40, 60, 80].map((n) => (
                  <option key={n} value={n}>
                    &lt; {n}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Received" value={days} onChange={(e) => within(+e.target.value)}>
              <option value={0}>Any date</option>
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </div>
        </div>
        {search && (
          <button className="link" onClick={() => query('')}>
            Clear search · {search} ×
          </button>
        )}
        <div className="scroll panel flush">
          <table className="queue">
            <thead>
              <tr>
                {[
                  '',
                  'Ref',
                  'Business',
                  'Product',
                  'Amount ৳',
                  'Stage',
                  'Docs',
                  ...(scores ? ['Authenticity', 'CIB', 'Top signal', 'Risk'] : []),
                  'Age',
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr
                  key={r.ref}
                  className={selected.includes(r.ref) ? 'selected' : ''}
                  onClick={() => go('case/' + r.ref)}
                >
                  <td>
                    <input
                      aria-label={'Select ' + r.ref}
                      type="checkbox"
                      checked={selected.includes(r.ref)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        select(e.target.checked ? [...selected, r.ref] : selected.filter((k) => k !== r.ref))
                      }
                    />
                  </td>
                  <td>
                    <a href={'#case/' + r.ref}>
                      <code>{r.ref}</code>
                    </a>
                  </td>
                  <td className="cut" title={r.name}>
                    <b>{r.name}</b>
                  </td>
                  <td className="cut product" title={r.product}>
                    {r.product.replace('Working capital', 'WC').replace('Term loan', 'Term')}
                  </td>
                  <td className="num">{money(r.amount)}</td>
                  <td>
                    <Stage value={r.stage} />
                  </td>
                  <td>
                    <span className="row">
                      <span className="doc-ticks">
                        {seq(r.required).map((i) => (
                          <i key={i} className={i < r.received ? 'filled' : ''} />
                        ))}
                      </span>
                      <code>
                        {r.received}/{r.required}
                      </code>
                    </span>
                  </td>
                  {scores && (
                    <>
                      <td>
                        {r.auth == null ? (
                          '—'
                        ) : (
                          <span className="row" style={{ color: ink(r.auth) }}>
                            <Meter value={r.auth} />
                            {r.auth}
                          </span>
                        )}
                      </td>
                      <td>
                        {r.worst && r.worst !== 'BLW' ? <CibClass code={r.worst} /> : r.worst || '—'}　{r.cib}
                      </td>
                      <td className="cut signal" title={r.signal}>
                        {r.signal || '—'}
                      </td>
                      <td>{r.grade ? <RiskGrade grade={r.grade} /> : '—'}</td>
                    </>
                  )}
                  <td>{age(r)}d</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!view.length && (
            <div className="panel">
              {!items.length && !search ? (
                <div className="empty stack">
                  <h2>
                    {system && !['CSV', 'Manual'].includes(system)
                      ? 'Listening for applications'
                      : 'No cases yet'}
                  </h2>
                  <small>
                    {lastPull ? 'Last pull · ' + when(lastPull) : 'No pull recorded'} · {steps.length} of 6
                    setup steps done
                  </small>
                  {sample && me.base === 'Maker' && (
                    <Button
                      onClick={async () => {
                        await api('sample', {});
                        reload();
                      }}
                    >
                      Load sample cases
                    </Button>
                  )}
                </div>
              ) : (
                'No cases in this view. '
              )}
              {allowed('start') && (
                <button className="link" onClick={() => go('new')}>
                  Start a case
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
