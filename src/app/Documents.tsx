import { useRef, useState } from 'react';
import { ExtractField, AuditEvent } from '../components/Solutions';
import { api, Button, go, useBank, useLoad, download, Form, Tag, Header } from './ui';
import './solutions.css';

export type Batch = {
  id: string;
  at: number;
  owner: string;
  kind: string;
  files: number;
  status: string;
  review: number;
  revision: number;
  sample: boolean;
};
type Value = {
  label: string;
  key: string;
  value: string;
  original: string;
  page: number;
  confidence: number;
  box: number[] | null;
  items: string[];
  problems: string[];
  by?: string;
  reason?: string;
};
export type Review = Batch & {
  signedBy?: string;
  documents: { file: string; id: string; pages: number; fields: Value[]; lines?: string[] }[];
  events: { actor: string; at: number; event: string; note?: string }[];
};
const locked = (d: Batch) => ['signed_off', 'exported'].includes(d.status);
async function save(ids: string[], format: string, reload: () => void) {
  const value = await api<string>('intake/export', { ids, format });
  download(
    'intake.' + format,
    format === 'csv' ? value : JSON.stringify(value, null, 2),
    format === 'csv' ? 'text/csv' : 'application/json',
  );
  reload();
}
function Exports({ ids, reload }: { ids: string[]; reload: () => void }) {
  return (
    <>
      {['csv', 'json'].map((format) => (
        <Button key={format} disabled={!ids.length} onClick={() => save(ids, format, reload)}>
          Export {format.toUpperCase()}
        </Button>
      ))}
    </>
  );
}
export function Documents() {
  const { route } = useBank();
  return route[1] ? <Inspect id={route[1]} /> : <Batches />;
}
function Batches() {
  const { allowed, publicDemo, notify } = useBank();
  const [data, load] = useLoad<{ batches: Batch[]; kinds: { id: string; label: string }[] }>('intake');
  const [ids, select] = useState<string[]>([]);
  const [kind, choose] = useState('');
  const [busy, working] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const read = async (files?: FileList) => {
    if (busy || (!files?.length && files !== undefined)) return;
    const form = new FormData();
    if (files) {
      for (const file of files) form.append('files', file);
      form.append('kind', kind);
    }
    working(true);
    try {
      const rows = await api<Batch[]>(files ? 'intake' : 'intake/sample', files ? form : {});
      go('documents/' + rows[0].id);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      working(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <>
      <Header title="Document intake" path="Work" status={<Tag tone="blue">Local extraction</Tag>}>
        {allowed('export') && <Exports ids={ids} reload={load} />}
        <Button variant="primary" onClick={() => read()} disabled={busy}>
          Try the sample
        </Button>
      </Header>
      <div className="stack">
        {!publicDemo && (
          <section
            className="panel spread doc-drop"
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              read(e.dataTransfer.files);
            }}
          >
            <div>
              <h2>{busy ? 'Reading files…' : 'Drop documents here'}</h2>
              <p>PDF, JPEG, PNG or HEIC · One batch per kind</p>
            </div>
            <div className="row wrap">
              <select aria-label="Document kind" value={kind} onChange={(e) => choose(e.target.value)}>
                <option value="">Detect kind</option>
                {data?.kinds.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              <input
                ref={input}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.heic,.heif"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) read(e.target.files);
                }}
              />
              <Button disabled={busy} onClick={() => input.current?.click()}>
                Choose files
              </Button>
            </div>
          </section>
        )}
        <section className="panel stack">
          <h2>Batches</h2>
          {!data?.batches.length ? (
            <p>
              Try three sample invoices and a contract. Check the invoice total against its line items and
              confirm each BIN against the register before sign-off.
            </p>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th></th>
                    <th>Kind</th>
                    <th>Received</th>
                    <th>Files</th>
                    <th>To review</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.batches.map((b) => (
                    <tr key={b.id}>
                      <td>
                        {allowed('export') && (
                          <input
                            aria-label={'Select ' + b.id}
                            type="checkbox"
                            disabled={!locked(b)}
                            checked={ids.includes(b.id)}
                            onChange={(e) =>
                              select(e.target.checked ? [...ids, b.id] : ids.filter((v) => v !== b.id))
                            }
                          />
                        )}
                      </td>
                      <td>
                        {b.kind} {b.sample && '· Sample'}
                      </td>
                      <td>{new Date(b.at * 1000).toLocaleString()}</td>
                      <td>{b.files}</td>
                      <td>{b.review}</td>
                      <td>
                        <Tag tone={locked(b) ? 'green' : 'amber'}>{b.status.replace('_', ' ')}</Tag>
                      </td>
                      <td>
                        <Button onClick={() => go('documents/' + b.id)}>Open batch</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
function Inspect({ id }: { id: string }) {
  const path = 'intake/' + id;
  const [d, load] = useLoad<Review>(path);
  const { me, allowed, publicDemo } = useBank();
  const [index, select] = useState(0);
  const [focus, set] = useState<Value>();
  const [page, show] = useState(1);
  const mark = useRef<HTMLSpanElement>(null);
  if (!d) return <p>Opening batch…</p>;
  const doc = d.documents[index];
  const box = focus?.page === page ? focus?.box : null;
  const signed = locked(d);
  const own = me.id === d.owner || d.events.some((e) => e.actor === me.id && e.event === 'field_changed');
  const jump = () => mark.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return (
    <>
      <Header
        title={d.kind + ' · ' + d.files + ' ' + (d.files === 1 ? 'file' : 'files')}
        path="Document intake"
        status={
          <Tag tone={d.review ? 'amber' : 'green'}>
            {signed ? d.status.replace('_', ' ') : d.review + ' to review'}
          </Tag>
        }
      >
        <Button onClick={() => go('documents')}>All batches</Button>
        <Button onClick={load}>Refresh</Button>
        {signed ? (
          allowed('export') && <Exports ids={[id]} reload={load} />
        ) : (
          <Button
            variant="primary"
            disabled={!!d.review || own || !allowed('signoff')}
            onClick={async () => {
              await api(path + '/signoff', { revision: d.revision });
              load();
            }}
          >
            Sign off
          </Button>
        )}
      </Header>
      <div className="stack">
        {d.sample && (
          <div className="soft">
            Sample only ·{' '}
            {d.kind === 'Invoice'
              ? 'The sample register contains BINs 123456781, 123456782 and 123456783. Add the line items to check the total. '
              : ''}
            {publicDemo && !signed ? 'Correct as Maker, then switch View as to Checker to sign.' : ''}
          </div>
        )}
        <div className="solution-pair">
          <section className="panel stack doc-source">
            <div className="spread">
              <select
                aria-label="File"
                value={index}
                onChange={(e) => {
                  select(Number(e.target.value));
                  show(1);
                  set(undefined);
                }}
              >
                {d.documents.map((file, i) => (
                  <option key={file.id} value={i}>
                    {file.file} · {file.fields.filter((v) => v.problems.length).length} to review
                  </option>
                ))}
              </select>
              <select aria-label="Page" value={page} onChange={(e) => show(+e.target.value)}>
                {Array.from({ length: doc.pages }, (_, i) => (
                  <option key={i} value={i + 1}>
                    p. {i + 1}
                  </option>
                ))}
              </select>
            </div>
            <div className="doc-viewport">
              <div className="doc-paper">
                {doc.lines ? (
                  <div className="doc-synthetic">
                    {doc.lines.map((l, i) => (
                      <div key={i}>{l}</div>
                    ))}
                  </div>
                ) : (
                  <img
                    src={'/api/' + path + '/page/' + doc.id + '/' + page}
                    alt={doc.file + ' page ' + page}
                    onLoad={() => {
                      if (box) jump();
                    }}
                  />
                )}
                {box && (
                  <span
                    ref={mark}
                    style={{
                      left: box[0] * 100 + '%',
                      top: box[1] * 100 + '%',
                      width: (box[2] - box[0]) * 100 + '%',
                      height: (box[3] - box[1]) * 100 + '%',
                    }}
                  />
                )}
              </div>
            </div>
          </section>
          <div className="stack">
            <section className="panel stack">
              <div className="spread">
                <h2>Extracted fields</h2>
                <span>Choose a source to inspect it</span>
              </div>
              {doc.fields.map((v) => (
                <div key={v.key}>
                  <ExtractField
                    label={v.label}
                    value={v.value || 'Missing'}
                    state={v.problems.length ? 'review' : 'valid'}
                    source={
                      <button
                        className="doc-link"
                        onClick={() => {
                          show(v.page);
                          set(v);
                          requestAnimationFrame(jump);
                        }}
                      >
                        p. {v.page} · {Math.round(v.confidence * 100)}%
                      </button>
                    }
                  />
                  <div className="spread doc-actions">
                    <span>{v.problems.join(' · ') || v.reason}</span>
                    {!signed && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          set(focus?.key === v.key ? undefined : v);
                          show(v.page);
                        }}
                      >
                        {focus?.key === v.key ? 'Close' : v.problems.length ? 'Review' : 'Edit'}
                      </Button>
                    )}
                  </div>
                  {!signed && focus?.key === v.key && (
                    <Form
                      key={doc.id + v.key + d.revision}
                      submit={async (form) => {
                        const values = Object.fromEntries(new FormData(form));
                        await api(path + '/field', {
                          document: doc.id,
                          key: v.key,
                          revision: d.revision,
                          ...values,
                        });
                        set(undefined);
                        load();
                      }}
                    >
                      {v.items.length > 0 && <p>Line items · {v.items.join(' + ')}</p>}
                      <label>
                        {v.label}
                        <input name="value" defaultValue={v.value} />
                      </label>
                      <label>
                        Reason for correction or verification
                        <input name="reason" required minLength={3} />
                      </label>
                      <Button>Save review</Button>
                    </Form>
                  )}
                </div>
              ))}
              {!signed && (
                <p>
                  {d.review
                    ? 'Resolve the flagged fields on each file.'
                    : own || !allowed('signoff')
                      ? 'Ready for a different checker to sign.'
                      : 'Ready for your sign-off.'}
                </p>
              )}
            </section>
            <section className="panel stack">
              <h2>Audit trail</h2>
              {d.events
                .slice()
                .reverse()
                .map((e, i) => (
                  <AuditEvent
                    key={i}
                    time={new Date(e.at * 1000).toLocaleTimeString()}
                    event={e.actor + ' · ' + e.event.replaceAll('_', ' ') + (e.note ? ' · ' + e.note : '')}
                  />
                ))}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
