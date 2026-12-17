import { useState, useRef } from 'react';
import { api, go, useBank, useLoad, Header, Tag, Button, Field, when, download } from './ui';
import { useDesk } from './model';
import { Steps, paths } from './Bulk';

type Feed = {
  mapping: Record<string, string>;
  output: Record<string, string>;
  system: string;
  version: number;
  interval: number;
};
type Server = { host: string; system: string; auth: string; signed: boolean };
type Settings = {
  config: Feed;
  server: Server;
  systems: string[];
  example: Record<string, unknown>;
  default: Record<string, string>;
};
type Result = { received: number; errors: [number, string][]; created: number };
type Monitor = {
  system: string;
  interval: number;
  last: number;
  failures: number;
  items: { id: number; at: number; ref: string; kind: string; state: string; detail: string }[];
};
const descriptions: Record<string, string> = {
  Sample: 'Three fictional applications',
  REST: 'HTTPS · OAuth or bearer · signed webhook',
  SFTP: 'SSH key · scheduled CSV manifest',
  Twenty: 'Read opportunities over REST',
  Salesforce: 'Read query records',
  Dataverse: 'Read a Web API collection',
  CSV: 'Map an Excel or CSV export',
  Manual: 'Start with individual files',
};
const required = ['external', 'name', 'amount', 'product', 'branch'];
const manual = (s: string) => !s || ['Manual', 'CSV'].includes(s);
export function Pull() {
  const { notify, allowed, me, sample } = useBank(),
    { reload, system } = useDesk(),
    [pulling, busy] = useState(false);
  if (
    manual(system) ||
    (system === 'Sample' && !sample) ||
    !(allowed('connect') || (me.base === 'Maker' && allowed('start')))
  )
    return null;
  return (
    <Button
      variant="primary"
      disabled={pulling}
      onClick={async () => {
        busy(true);
        try {
          const result = await api<Result>('pull', {});
          notify(result.received + ' received · ' + result.created + ' created');
          reload();
        } finally {
          busy(false);
        }
      }}
    >
      {pulling ? 'Pulling…' : 'Pull now'}
    </Button>
  );
}
export function Sync() {
  const { allowed } = useBank(),
    { lastPull } = useDesk(),
    [monitor, reload] = useLoad<Monitor>('sync?last=' + lastPull);
  return (
    <>
      <Header title="Sync" path="Monitor" status={<Tag tone="blue">Shadow mode</Tag>}>
        <Button onClick={reload}>Refresh</Button>
        {allowed('connect') && <Button onClick={() => go('connector')}>Configure connector</Button>}
        <Pull />
      </Header>
      {monitor && (
        <div className="stack">
          <div className="panel spread">
            <div>
              <h2>{monitor.system || 'No connector saved'}</h2>Last pull · {when(monitor.last)}
            </div>
            <span>{monitor.interval ? 'Every ' + monitor.interval + ' minutes' : 'Manual intake'}</span>
            <Tag tone={monitor.failures ? 'red' : 'neutral'}>
              {monitor.failures >= 3
                ? 'Automatic retries paused'
                : monitor.failures + ' consecutive failures'}
            </Tag>
          </div>
          <div className="panel scroll">
            <p>
              Approved and rejected decisions are held here. No outbound writes are enabled. Use Pull now to
              retry an inbound failure after correcting its cause.
            </p>
            <table>
              <thead>
                <tr>
                  {['Time', 'Job', 'Case', 'Status', 'Details'].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monitor.items.map((r) => (
                  <tr key={r.id}>
                    <td>{when(r.at)}</td>
                    <td>{r.kind}</td>
                    <td>{r.ref || '—'}</td>
                    <td>
                      <Tag tone={r.state === 'Done' ? 'green' : r.state === 'Held' ? 'amber' : 'red'}>
                        {r.state}
                      </Tag>
                    </td>
                    <td>{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
function Wizard({ settings }: { settings: Settings }) {
  const { config, systems, server } = settings,
    { notify, refresh, sample } = useBank(),
    { reload } = useDesk();
  const [f, set] = useState(config),
    [step, next] = useState(0),
    [result, show] = useState<Result>(),
    [pending, busy] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    isDemo = f.system === 'Sample',
    local = manual(f.system);
  const ready = local || isDemo || server.system === f.system;
  const change = (data: Partial<Feed>) => {
    set({ ...f, ...data });
    show(undefined);
  };
  const select = (system: string) => {
    change({ system, interval: 0 });
    next(1);
  };
  const conn = {
    System: f.system,
    Protocol: descriptions[f.system],
    Host: local || isDemo ? 'This workspace' : ready ? server.host || 'Not configured' : 'Not configured',
    Authentication: local || isDemo ? 'Local' : server.auth,
    Webhook: server.signed && f.system === 'REST' ? 'Signed · POST /hooks/loanassay' : 'Off',
    'Pull schedule': f.interval ? 'Every ' + f.interval + ' minutes' : 'Manual',
  };
  const test = async () => {
    busy(true);
    show(undefined);
    try {
      show(await api<Result>('connector/test', f));
    } finally {
      busy(false);
    }
  };
  const finish = async () => {
    busy(true);
    try {
      await api('connector', f);
      refresh();
      reload();
      notify('Connector saved in shadow mode');
      go('sync');
    } finally {
      busy(false);
    }
  };
  const [extra, expand] = useState(false);
  const keys = [
      ...new Set([
        ...Object.keys(settings.default),
        ...Object.keys(f.mapping),
        ...(extra ? Object.keys(paths) : []),
      ]),
    ],
    issues = required.filter((k) => !f.mapping[k]);
  const row = (k: string, out: boolean) => {
    const src = out ? 'output' : 'mapping',
      path = f[src][k] || '',
      conflict = !!path && Object.values(f[src]).filter((v) => v === path).length > 1;
    const example =
      isDemo && settings.default[k] === path
        ? path.split('.').reduce<any>((a, b) => a?.[b], settings.example)
        : undefined;
    return (
      <tr key={src + k}>
        <td>
          <code>
            {out ? k : paths[k]}
            {required.includes(k) && ' *'}
          </code>
        </td>
        <td>{out ? '→' : '←'}</td>
        <td>
          <input
            aria-label={src + ' ' + k}
            value={path}
            onChange={(e) => change({ [src]: { ...f[src], [k]: e.target.value } })}
          />
        </td>
        <td>{out ? 'LoanAssay' : 'LOS'}</td>
        <td>
          {out
            ? 'Held'
            : k === 'branch'
              ? 'Pad to 4'
              : k === 'amount'
                ? 'BDT'
                : k === 'product'
                  ? 'Product code'
                  : 'Trim'}
        </td>
        <td className="cut">{String(example ?? '—')}</td>
        <td>
          {conflict ? (
            <Tag tone="red">Conflict</Tag>
          ) : out ? (
            <Tag tone="blue">Shadow</Tag>
          ) : path ? (
            <Tag tone="green">Mapped</Tag>
          ) : required.includes(k) ? (
            <Tag tone="red">Required</Tag>
          ) : (
            <Tag>Optional</Tag>
          )}
        </td>
      </tr>
    );
  };
  const testBar = (
    <div className="spread inset">
      {result ? (
        <>
          <Tag tone={result.errors.length ? 'red' : 'green'}>
            {result.errors.length ? 'Review mapping' : 'Test pull passed'}
          </Tag>
          <span>
            {result.received} applications · {result.errors.length} errors · nothing written
          </span>
        </>
      ) : (
        <small>Read and validate without creating cases.</small>
      )}
      <Button disabled={pending || !ready} onClick={test}>
        {pending ? 'Testing…' : 'Run test pull'}
      </Button>
    </div>
  );
  return (
    <div className="stack">
      <Header
        title="Connect your loan origination system"
        path="Setup · Connectors"
        status={<Tag tone="blue">Step {step + 1} of 4</Tag>}
      >
        <Button variant="ghost" onClick={() => go('overview')}>
          Cancel
        </Button>
        {step > 0 && <Button onClick={() => next(step === 3 && local ? 1 : step - 1)}>Back</Button>}
        <Button
          variant="primary"
          disabled={
            pending ||
            (step === 1 && !ready) ||
            (step === 2 && !!issues.length) ||
            (step === 3 && !local && (!result || !!result.errors.length))
          }
          onClick={() => (step === 3 ? finish() : next(step === 1 && local ? 3 : step + 1))}
        >
          {step === 3 ? 'Save connection' : 'Continue'}
        </Button>
      </Header>
      <Steps step={step} labels={['Choose system', 'Authenticate', 'Map fields', 'Test and schedule']} />
      {step === 0 ? (
        <div className="four">
          {systems.map((k) => (
            <button
              key={k}
              className={'panel stack method ' + (f.system === k ? 'selected' : '')}
              onClick={() => select(k)}
            >
              <h2>{k}</h2>
              <span>{descriptions[k]}</span>
              <b>Choose →</b>
            </button>
          ))}
        </div>
      ) : (
        <div className="wide">
          <aside className="stack">
            <section className="panel stack">
              <div className="spread">
                <h2>Connection</h2>
                <Tag tone={local || isDemo ? 'blue' : ready ? 'green' : 'amber'}>
                  {local || isDemo ? 'Local' : ready ? 'Configured' : 'Pending'}
                </Tag>
              </div>
              {Object.entries(conn).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <p>{v}</p>
                </div>
              ))}
            </section>
            <section className="panel stack">
              <h2>Other connectors</h2>
              {systems
                .filter((k) => k !== f.system)
                .map((k) => (
                  <button className="spread" key={k} onClick={() => select(k)}>
                    <b>{k}</b>Use
                  </button>
                ))}
            </section>
          </aside>
          <section className="panel flush scroll">
            {step === 1 ? (
              <div className="stack inset">
                <h2>Authentication · {f.system}</h2>
                {local ? (
                  <p>
                    Use staff accounts and your approved branch scope. No integration credentials are needed.
                  </p>
                ) : isDemo ? (
                  <p>
                    Use three fictional applications to test field mapping locally.{' '}
                    {sample
                      ? 'Pull now can import the sample into this training workspace.'
                      : 'Test only. Sample data cannot be written into this workspace.'}
                  </p>
                ) : (
                  <>
                    <p>
                      IT supplies the approved host and credentials on the private server. Restart the service
                      after changing these settings.
                    </p>
                    <code className="soft">
                      LOS_SYSTEM={f.system}
                      <br />
                      {f.system === 'SFTP'
                        ? 'LOS_HOST · LOS_USER · LOS_MANIFEST · LOS_PRIVATE_KEY · LOS_KNOWN_HOSTS'
                        : 'LOS_URL · LOS_TOKEN or LOS_TOKEN_URL + LOS_CLIENT_ID + LOS_CLIENT_SECRET · optional LOS_LIST_PATH'}
                    </code>
                    <Tag tone={ready ? 'green' : 'amber'}>
                      {ready
                        ? 'Server configuration found. Test the feed after mapping.'
                        : 'Waiting for IT configuration'}
                    </Tag>
                  </>
                )}
              </div>
            ) : step === 2 ? (
              <>
                <div className="spread inset">
                  <h2>Field mapping</h2>
                  <small>* Required · {issues.length} missing</small>
                  <div className="row">
                    <input
                      hidden
                      type="file"
                      ref={picker}
                      accept=".json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const mapping = JSON.parse(await file.text());
                        if (
                          !mapping ||
                          !Object.entries(mapping).every(
                            ([k, v]) => keys.includes(k) && typeof v === 'string',
                          )
                        )
                          throw Error('Choose a mapping JSON exported here');
                        change({ mapping });
                      }}
                    />
                    <Button variant="ghost" onClick={() => picker.current?.click()}>
                      Import mapping JSON
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        download('mapping.json', JSON.stringify(f.mapping, null, 2), 'application/json')
                      }
                    >
                      Export
                    </Button>
                    <Button onClick={() => change({ mapping: settings.default })}>Auto-map</Button>
                  </div>
                </div>
                <table className="policy connector-grid">
                  <thead>
                    <tr>
                      {['LoanAssay field', '', 'LOS field', 'Owner', 'Transform', 'Sample', 'Status'].map(
                        (k) => (
                          <th key={k}>{k}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => row(k, false))}
                    {Object.keys(f.output).map((k) => row(k, true))}
                  </tbody>
                </table>
                {!extra && (
                  <button className="link" onClick={() => expand(true)}>
                    + Show additional fields
                  </button>
                )}
                {testBar}
              </>
            ) : (
              <div className="inset stack">
                <h2>Test and schedule</h2>
                {!local && testBar}
                {!local && !isDemo && (
                  <Field label="Pull schedule">
                    <select value={f.interval} onChange={(e) => set({ ...f, interval: +e.target.value })}>
                      {[0, 5, 15, 60, 1440].map((v) => (
                        <option key={v} value={v}>
                          {v ? 'Every ' + v + ' minutes' : 'On demand'}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <p>
                  Shadow mode is locked. Only inbound application data can be imported. Decisions stay in this
                  workspace.
                </p>
              </div>
            )}
            {result?.errors.map(([i, e]) => (
              <p key={i} className="error inset">
                Row {i} · {e}
              </p>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
export function Connector() {
  const [config] = useLoad<Settings>('connector');
  return config ? <Wizard settings={config} /> : <div className="panel">Opening connectors…</div>;
}
