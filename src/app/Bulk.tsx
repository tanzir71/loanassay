import { useState, useEffect } from 'react';
import { FieldMappingRow } from '../components';
import { useDesk, template, seq } from './model';
import {
  api,
  go,
  csv,
  useLoad,
  useBank,
  Header,
  Button,
  Tag,
  CaseTabs,
  Form,
  Field,
  SeverityBar,
} from './ui';
import { filesFor, labels, Documents } from './Intake';
export const paths: Record<string, string> = {
  name: 'applicant.trade_name',
  legal: 'applicant.legal_form',
  tin: 'applicant.etin',
  nid: 'applicant.nid',
  product: 'case.product_code',
  amount: 'case.amount_bdt',
  branch: 'case.branch_code',
  external: 'case.external_id',
  cif: 'applicant.cif',
  rm: 'case.rm_id',
  turnover: 'financials.turnover_bdt',
  guarantor: 'parties.guarantors',
  sister: 'parties.sister_concerns',
  established: 'applicant.established',
  remarks: 'case.remarks',
  secured: 'case.secured',
};
const aliases: Record<string, string[]> = {
  name: ['applicant', 'applicantname', 'businessname', 'tradename', 'customername', 'company'],
  legal: ['legalform', 'constitution'],
  amount: ['loanamount', 'loanamttk', 'amountrequested', 'amountbdt'],
  product: ['productcode', 'facility'],
  branch: ['branchcode', 'brcode'],
  tin: ['etin'],
  nid: ['ownernid', 'proprietornid'],
  external: ['applicationid', 'externalid', 'appno'],
  rm: ['rmid'],
  turnover: ['annualturnover', 'turnoveryr'],
  established: ['bizstart'],
  guarantor: ['guarantor1'],
  sister: ['sisterconcern'],
};
const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
function guess(column: string) {
  const v = normalize(column);
  return (
    Object.keys(paths).find((k) => k === v || normalize(paths[k]) === v || aliases[k]?.includes(v)) || ''
  );
}
const required = ['name', 'amount', 'branch', 'product'];
type Mapping = Record<string, string>;
type Result = { errors: [number, string][]; refs: string[]; valid: number };
export function Steps({ labels, step }: { labels: string[]; step: number }) {
  return (
    <div className="four steps-bar">
      {labels.map((k, i) => (
        <div key={k} className="panel">
          <i style={{ background: i < step ? 'var(--green)' : i === step ? 'var(--teal)' : 'var(--line)' }} />
          <b>{i + 1}</b>　{k} {i < step && '✓'}
        </div>
      ))}
    </div>
  );
}
export function Bulk() {
  const { sheets, source, documents: docs, clear, pick, pendingFile, reload, products } = useDesk(),
    { allowed, notify, me, publicDemo } = useBank();
  const [maps, refresh] = useLoad<Record<string, Mapping>>('mappings');
  const [sheet, choose] = useState(''),
    [view, tab] = useState('sheet'),
    [mapping, set] = useState<Mapping>({}),
    [batch, reset] = useState(crypto.randomUUID()),
    [defaults, change] = useState<Mapping>({
      branch: me.branch === '*' ? '' : me.branch.split(',')[0],
      product: Object.keys(products)[0],
    }),
    [review, check] = useState<Result>(),
    [busy, wait] = useState(false),
    [edits, edit] = useState<Record<number, Mapping>>({}),
    [offset, page] = useState(0);
  const names = Object.keys(sheets),
    table = sheets[sheet] || sheets[names[0]] || [];
  const folders = [...new Set(docs.map((d) => d.folder || ''))];
  const reads = folders.map((folder) => {
    const group = docs.filter((d) => d.folder === folder);
    return {
      fields: Object.assign({}, ...group.map((d) => d.fields), folder ? { external: folder } : {}),
      uploads: filesFor(group),
    };
  });
  const fields = [...new Set(reads.flatMap((r) => Object.keys(r.fields)))];
  const pdf = view === 'pdf',
    columns = pdf ? fields : (table[0] || []).map((k) => k.trim()),
    raw: string[][] = pdf
      ? reads.map((r) => fields.map((k) => String(r.fields[k] ?? '')))
      : table.slice(1).filter((row) => row.some((v) => v.trim()));
  const automatic = () => Object.fromEntries(columns.map((k) => [k, guess(k)]));
  const restart = () => {
    set(automatic());
    edit({});
    check(undefined);
    page(0);
    reset(crypto.randomUUID());
  };
  useEffect(() => {
    if (names.length) {
      choose(names[0]);
      tab('sheet');
    } else if (docs.length) tab('pdf');
  }, [sheets, docs.length]);
  useEffect(restart, [view, sheet, sheets, docs]);
  const used = columns.map((k) => mapping[k]).filter(Boolean),
    duplicate = new Set(used).size !== used.length || new Set(columns).size !== columns.length;
  const rows = raw.map((r, i) => {
    const columnsData = Object.fromEntries(
      columns.flatMap((k, j) => (mapping[k] ? [[mapping[k], r[j]?.trim() || '']] : [])),
    );
    const upload = pdf
      ? reads[i]
      : reads.find((g) => g.fields.external && g.fields.external === columnsData.external);
    const values: Record<string, string> = { ...defaults, ...columnsData, ...edits[i] };
    return { ...values, files: upload?.uploads || {} } as Mapping & { files: Mapping };
  });
  const attached = sumFiles(rows),
    allLinked = attached === docs.length;
  const validate = async (commit: boolean) => {
    wait(true);
    try {
      const result = await api<Result>('batch', { batch, rows, commit });
      check(result);
      if (result.refs.length) {
        clear();
        reload();
        go('cases');
        notify('Created ' + result.refs.length + ' cases');
      }
    } finally {
      wait(false);
    }
  };
  const current = review ? 3 : columns.length || (pdf && docs.length) ? 2 : 0;
  const missing = required.filter((k) => !used.includes(k) && !defaults[k]);
  const invalid = duplicate || !!pendingFile || busy || !rows.length || !allLinked;
  return (
    <div className="stack bulk">
      <Header
        path="Cases · Bulk upload"
        title={review ? 'Check rows and create cases' : 'Map fields from your file'}
        status={<Tag tone="blue">Step {current + 1} of 4</Tag>}
      >
        <Button
          variant="ghost"
          onClick={() => {
            clear();
            go('cases');
          }}
        >
          Discard
        </Button>
        <Button variant="ghost" onClick={() => csv('applications.csv', template)}>
          Get template
        </Button>
        <Button onClick={() => pick('bulk')}>{publicDemo ? 'Load sample sheet' : 'Choose file'}</Button>
        {review && <Button onClick={() => check(undefined)}>Back to mapping</Button>}
        {!!rows.length && (
          <Button
            variant="primary"
            disabled={invalid}
            onClick={() => validate(!!review && !review.errors.length)}
          >
            {busy
              ? 'Checking…'
              : review && !review.errors.length
                ? 'Create ' + rows.length + (rows.length === 1 ? ' case' : ' cases')
                : 'Check ' + rows.length + (rows.length === 1 ? ' row' : ' rows')}
          </Button>
        )}
      </Header>
      <Steps
        step={current}
        labels={['Drop file', 'Pick sheet', 'Map fields', 'Check rows and create cases']}
      />
      {!docs.length && !names.length ? (
        <button className="la-drop" onClick={() => pick('bulk')}>
          <span className="la-drop__icon">⇧</span>
          <b>
            {pendingFile
              ? 'Reading ' + pendingFile
              : publicDemo
                ? 'Load a fictional branch register'
                : 'Choose CSV, Excel or a ZIP of application folders'}
          </b>
          <small>
            One application per row or folder. Use the application ID as the folder name to link files and
            spreadsheet rows.
          </small>
        </button>
      ) : (
        <div className="wide">
          <div className="stack">
            <div className="panel stack">
              <b className="cut">{pdf ? 'Document fields' : source || 'Spreadsheet'}</b>
              {names.length > 0 && !pdf && (
                <select aria-label="Sheet" value={sheet} onChange={(e) => choose(e.target.value)}>
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              )}
              <small>
                {raw.length} rows · {docs.length} documents
              </small>
              <div className="preview">
                {seq(Math.min(6, raw.length + 1)).map((i) => (
                  <div key={i}>
                    {columns.slice(0, 5).map((k, j) => (
                      <span key={j} title={i ? raw[i - 1][j] || '' : k}>
                        {i ? (mapping[k] === 'nid' ? '••••' : raw[i - 1][j]) : k}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
              <div className="spread">
                Mapped{' '}
                <b>
                  {used.length} of {columns.length}
                </b>
              </div>
              <div className="spread">
                Unmapped <b>{columns.length - used.length}</b>
              </div>
              {columns.length > 0 && (
                <SeverityBar
                  width={190}
                  parts={[
                    { n: used.length, color: 'var(--green)' },
                    { n: columns.length - used.length, color: '#c4cbd5' },
                  ]}
                />
              )}
              {duplicate && <p className="error">Use unique headers and map each target only once.</p>}
              {!allLinked && (
                <p className="error">
                  Match each folder to one application ID, or import the document fields separately.
                </p>
              )}
              <small>Defaults for unmapped fields</small>
              {(['branch', 'product'] as const).map(
                (k) =>
                  !used.includes(k) && (
                    <Field label={labels[k]} key={k}>
                      {k === 'branch' ? (
                        <input
                          value={defaults[k]}
                          onChange={(e) => {
                            change({ ...defaults, [k]: e.target.value });
                            check(undefined);
                          }}
                        />
                      ) : (
                        <select
                          value={defaults[k]}
                          onChange={(e) => {
                            change({ ...defaults, [k]: e.target.value });
                            check(undefined);
                          }}
                        >
                          {Object.keys(products).map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      )}
                    </Field>
                  ),
              )}
            </div>
            <section className="panel stack">
              <h2>Saved mappings</h2>
              {Object.entries(maps || {}).map(([k, m]) => (
                <button
                  className="soft"
                  key={k}
                  onClick={() => {
                    set(m);
                    check(undefined);
                    edit({});
                  }}
                >
                  {k}
                </button>
              ))}
              <Form
                submit={async (form) => {
                  const d = new FormData(form);
                  await api('mappings', { name: d.get('name'), columns: mapping, shared: d.has('shared') });
                  refresh();
                  notify('Saved mapping');
                }}
              >
                <input required placeholder="Template name" name="name" />
                {allowed('connect') && (
                  <label>
                    <input name="shared" type="checkbox" /> Share with team
                  </label>
                )}
                <Button>Save mapping</Button>
              </Form>
            </section>
          </div>
          <section className="panel flush scroll">
            <div className="spread inset">
              <CaseTabs
                value={view}
                items={[
                  { id: 'sheet', label: 'Spreadsheet columns', count: table[0]?.length || 0 },
                  { id: 'pdf', label: 'Fields read from PDFs', count: fields.length },
                  { id: 'los', label: 'Sync with LOS' },
                ]}
                onChange={tab}
              />
              {!review && (
                <Button variant="ghost" onClick={restart}>
                  Auto-map
                </Button>
              )}
            </div>
            {view === 'los' ? (
              <div className="inset stack">
                <b>LOS application fields</b>
                <p>
                  Use an exported register here or open Connectors to schedule pulls. Saved LOS mappings
                  appear in the sidebar.
                </p>
                {allowed('connect') && <Button onClick={() => go('connector')}>Open connectors</Button>}
                {Object.keys(paths).map((k) => (
                  <div className="spread" key={k}>
                    {labels[k] || k}
                    <code>{paths[k]}</code>
                  </div>
                ))}
              </div>
            ) : review ? (
              <div className="stack inset">
                <div className="spread">
                  <b>
                    {review.valid} ready · {review.errors.length} errors
                  </b>
                  <span>Correct and recheck every row before creating cases.</span>
                </div>
                {review.errors.length > 0 && (
                  <Button onClick={() => csv('row-errors.csv', [['Data row', 'Issue'], ...review.errors])}>
                    Export errors
                  </Button>
                )}
                <div className="scroll">
                  <table className="dense">
                    <thead>
                      <tr>
                        {['Row', 'Issue', ...new Set([...required, ...used])].map((k) => (
                          <th key={k}>{labels[k] || k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(offset, offset + 50).map((r, index) => {
                        const i = offset + index,
                          error = review.errors.find(([n]) => n === i + 1);
                        return (
                          <tr key={i}>
                            <td>{i + 1}</td>
                            <td className={error ? 'error' : 'good'}>{error?.[1] || 'Ready'}</td>
                            {[...new Set([...required, ...used])].map((k) => (
                              <td key={k}>
                                <input
                                  aria-label={k + ' row ' + (i + 1)}
                                  type={k === 'nid' ? 'password' : 'text'}
                                  value={r[k] || ''}
                                  onChange={(e) => {
                                    edit({ ...edits, [i]: { ...edits[i], [k]: e.target.value } });
                                    check({ ...review, errors: [[i + 1, 'Recheck after editing']] });
                                  }}
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="spread">
                  <Button disabled={!offset} onClick={() => page(offset - 50)}>
                    Previous
                  </Button>
                  <span>
                    Rows {offset + 1}–{Math.min(offset + 50, rows.length)}
                  </span>
                  <Button disabled={offset + 50 >= rows.length} onClick={() => page(offset + 50)}>
                    Next
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="la-map caps soft">
                  <span>Your column</span>
                  <span />
                  <span>LoanAssay field</span>
                  <span>Sample</span>
                  <span>Match</span>
                  <span>Status</span>
                </div>
                {columns.map((k, i) => {
                  const val = raw[0]?.[i] || '',
                    target = mapping[k];
                  return (
                    <FieldMappingRow
                      key={i}
                      source={k}
                      sample={target === 'nid' ? '•••• ' + val.slice(-4) : val}
                      field={paths[target] || null}
                      options={Object.values(paths)}
                      match={target ? (guess(k) === target ? (normalize(k) === target ? 100 : 90) : 100) : 0}
                      status={target ? 'mapped' : k ? 'pick' : 'skip'}
                      onChange={(v) =>
                        set({ ...mapping, [k]: Object.keys(paths).find((t) => paths[t] === v) || '' })
                      }
                    />
                  );
                })}
                {!columns.length && (
                  <p className="inset">
                    No fields read. Choose a spreadsheet or add the files through manual intake.
                  </p>
                )}
                <div className="spread soft">
                  <small>Exact names score 100, recognized aliases 90. Confirm all suggestions.</small>
                  <b className={missing.length ? 'error' : 'good'}>
                    {missing.length ? 'Fill during review · ' + missing.join(', ') : 'Required fields mapped'}
                  </b>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {docs.length > 0 && (
        <details className="panel">
          <summary>Review document types · {docs.length}</summary>
          <Documents docs={docs} />
        </details>
      )}
    </div>
  );
}
function sumFiles(rows: { files: Mapping }[]) {
  return rows.reduce((n, r) => n + Object.keys(r.files).length, 0);
}
