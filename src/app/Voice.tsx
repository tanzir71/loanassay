import { useState, type ReactNode } from 'react';
import { ExtractField, FlaggedText, AuditEvent } from '../components/Solutions';
import { api, Button, Header, Tag, Form, download, go, when, useBank, useLoad } from './ui';
import { modelOff, generate } from './generate';
import './solutions.css';

export type Brief = { format: string; audience: string; points: string; sources: string };
export type Guide = {
  id: string;
  name: string;
  tone: string;
  required: string[];
  banned: Record<string, string>;
  reading: number;
  limits: Record<string, number>;
};
export type Finding = { kind: string; start: number; end: number; note: string };
type Copy = {
  text: string;
  brief: Brief;
  findings: Finding[];
  score: number | null;
  limit: number;
  rules: Guide;
};
export type Draft = {
  id: string;
  owner: string;
  revision: number;
  guide: string;
  status: string;
  versions: Copy[];
  hash?: string;
  sample?: boolean;
  events: { actor: string; event: string; at: number; note?: string }[];
};
export type Studio = { guides: Guide[]; drafts: Draft[] };
function marked(text: string, flags: Finding[]) {
  const words = Array.from(text);
  const list: ReactNode[] = [];
  let pos = 0;
  for (const row of flags.filter((f) => f.kind !== 'Reading')) {
    if (row.end <= pos) continue;
    list.push(words.slice(pos, row.start).join(''));
    list.push(
      <FlaggedText key={row.start + '-' + row.end}>
        {words.slice(Math.max(pos, row.start), row.end).join('')}
      </FlaggedText>,
    );
    pos = row.end;
  }
  list.push(words.slice(pos).join(''));
  return list;
}
export function Voice() {
  const { route, allowed, publicDemo } = useBank();
  const [data, load] = useLoad<Studio>('voice');
  const id = route[1],
    d = data?.drafts.find((item) => item.id === id);
  if (!data) return <p>Opening copy desk…</p>;
  return (
    <>
      <Header title="Brand voice" path="Work" status={<Tag tone="blue">Export only</Tag>}>
        <Button onClick={() => go('voice')}>All drafts</Button>
        <Button onClick={load}>Refresh</Button>
        {allowed('voice_write') && (
          <>
            <Button
              onClick={async () => {
                const sample = await api<Draft>('voice/sample', {});
                go('voice/' + sample.id);
              }}
            >
              Try the sample
            </Button>
            <Button variant="primary" onClick={() => go('voice/new')}>
              New draft
            </Button>
          </>
        )}
      </Header>
      <div className="stack">
        {publicDemo && (
          <p className="soft">
            Write as Maker. Send for review and switch View as to Checker to approve or return the copy.
          </p>
        )}
        {d || (id === 'new' && allowed('voice_write')) ? (
          <Editor guides={data.guides} draft={d} reload={load} key={(d?.id || 'new') + '-' + d?.revision} />
        ) : (
          <section className="panel stack">
            <h2>Copy desk</h2>
            {data.drafts.length === 0 && <p>No drafts available for this role.</p>}
            {data.drafts.map((item) => (
              <div className="soft spread" key={item.id}>
                <div>
                  <b>{item.versions.at(-1)?.brief.points}</b>
                  <p>
                    {item.status.replace('_', ' ')} · {item.owner} · v{item.versions.length}
                  </p>
                </div>
                <Button onClick={() => go('voice/' + item.id)}>Open draft</Button>
              </div>
            ))}
          </section>
        )}
      </div>
    </>
  );
}
function Editor({ guides, draft: d, reload }: { guides: Guide[]; draft?: Draft; reload: () => void }) {
  const { me, allowed, generation, notify, publicDemo } = useBank();
  const v = d?.versions.at(-1);
  const [g, guide] = useState(d?.guide || guides[0].id);
  const [b, brief] = useState<Brief>(v?.brief || { format: 'post', points: '', audience: '', sources: '' });
  const [text, write] = useState(v?.text || '');
  const [waiting, busy] = useState(false);
  const [format, as] = useState('txt');
  const writer = allowed('voice_write') && (!d || (d.owner === me.id && d.status === 'draft'));
  const reviewer = d && d.status === 'in_review' && allowed('voice_approve') && d.owner !== me.id;
  const rules = (!writer || d?.sample ? v?.rules : guides.find((x) => x.id === g)) || guides[0];
  const clean = v && text === v.text && JSON.stringify(v.brief) === JSON.stringify(b) && g === d?.guide;
  const flags = clean ? v.findings : [];
  const act = async (action: string, note = '') => {
    await api('voice/' + d?.id + '/' + action, { revision: d?.revision, note });
    notify('Review updated');
    if (action === 'return') go('voice');
    else reload();
  };
  return (
    <div className="solution-pair">
      <section className="panel stack">
        <div className="spread">
          <h2>{d ? 'Version ' + d.versions.length : 'New brief'}</h2>
          <Tag tone={d?.hash ? 'green' : 'blue'}>{d?.status.replace('_', ' ') || 'Draft'}</Tag>
        </div>
        <Form
          submit={async () => {
            const value = await api<Draft>('voice', {
              id: d?.id,
              revision: d?.revision,
              brief: b,
              guide: g,
              text,
            });
            if (!d) go('voice/' + value.id);
            else reload();
          }}
        >
          <div className="two">
            <label>
              Style guide
              <select value={g} disabled={!writer || d?.sample} onChange={(e) => guide(e.target.value)}>
                {(d?.sample || !writer ? [rules] : guides).map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Format
              <select
                disabled={!writer}
                value={b.format}
                onChange={(e) => brief({ ...b, format: e.target.value })}
              >
                {['post', 'email', 'page', 'release'].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
          <p>{rules.tone}</p>
          <label>
            Audience
            <input
              disabled={!writer}
              required
              value={b.audience}
              onChange={(e) => brief({ ...b, audience: e.target.value })}
            />
          </label>
          <label>
            Key points
            <textarea
              disabled={!writer}
              required
              value={b.points}
              onChange={(e) => brief({ ...b, points: e.target.value })}
            />
          </label>
          <label>
            Sources · One per line. Cite as [1], [2] in the same sentence.
            <textarea
              disabled={!writer}
              value={b.sources}
              onChange={(e) => brief({ ...b, sources: e.target.value })}
            />
          </label>
          {writer &&
            (generation ? (
              <Button
                type="button"
                disabled={waiting || !b.points || !b.audience}
                onClick={async () => {
                  if (text && !confirm('Replace the current draft?')) return;
                  busy(true);
                  try {
                    write(await generate<string>('voice', { guide: g, brief: b }));
                  } finally {
                    busy(false);
                  }
                }}
              >
                {waiting ? 'Drafting…' : 'Generate draft'}
              </Button>
            ) : (
              <p>{modelOff}. You can paste or write copy below.</p>
            ))}
          {writer && (
            <label>
              Copy
              <textarea
                name="copy"
                required
                rows={6}
                value={text}
                disabled={waiting}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          )}
          {text && (
            <div style={{ whiteSpace: 'pre-wrap' }} className="soft">
              {marked(text, flags)}
            </div>
          )}
          {writer && (
            <Button disabled={waiting || !!clean} variant={clean ? 'secondary' : 'primary'}>
              Save and check
            </Button>
          )}
        </Form>
        {writer && d && (
          <Button disabled={!clean} variant="primary" onClick={() => act('submit')}>
            Send for review
          </Button>
        )}
        {reviewer && (
          <Form
            submit={async (f) => {
              const values = new FormData(f);
              await act(String(values.get('action')), String(values.get('note')));
            }}
          >
            <select name="action" aria-label="Review outcome">
              <option value="approve">Approve copy</option>
              <option value="return">Return to writer</option>
            </select>
            <textarea name="note" placeholder="Explain any outstanding flags or requested changes" />
            <Button variant="primary">Record review</Button>
          </Form>
        )}
        {d?.hash && (
          <>
            <code>
              {!publicDemo && 'SHA-256 · '}
              {d.hash}
            </code>
            <div className="row wrap">
              <select aria-label="Export format" value={format} onChange={(e) => as(e.target.value)}>
                <option value="txt">Plain text</option>
                <option value="md">Markdown</option>
                <option value="html">HTML</option>
              </select>
              <Button
                variant="primary"
                onClick={async () => {
                  const body = await api<string>('voice/' + d.id + '/export?format=' + format);
                  download('approved.' + format, body, format === 'html' ? 'text/html' : 'text/plain');
                  reload();
                }}
              >
                Export approved copy
              </Button>
            </div>
          </>
        )}
      </section>
      <div className="stack">
        <section className="panel stack">
          <h2>Guide checks</h2>
          {!clean ? (
            <p>Save the current version to check it.</p>
          ) : (
            ['Banned', 'Casing', 'Claim', 'Length', 'Reading'].map((k) => {
              const items = flags.filter((f) => f.kind === k);
              return (
                <div key={k}>
                  <ExtractField
                    label={k}
                    value={
                      k === 'Length'
                        ? Array.from(text).length + ' / ' + v.limit
                        : k === 'Reading'
                          ? v.score === null
                            ? 'Not checked'
                            : v.score + ' · target ' + rules.reading
                          : items.length + ' flagged'
                    }
                    state={items.length || (k === 'Reading' && v.score === null) ? 'review' : 'valid'}
                    source={k === 'Casing' ? rules.required.join(', ') : ''}
                  />
                  {items.slice(0, 25).map((f, i) => (
                    <p key={i}>
                      {k !== 'Reading' && k !== 'Length' && (
                        <b>{Array.from(text).slice(f.start, f.end).join('')} · </b>
                      )}
                      {f.note}
                    </p>
                  ))}
                </div>
              );
            })
          )}
        </section>
        <section className="panel stack">
          <h2>Approval trail</h2>
          {d?.events
            .slice()
            .reverse()
            .map((e, i) => (
              <AuditEvent
                key={i}
                time={when(e.at)}
                event={[e.actor, e.event.replaceAll('_', ' '), e.note].filter(Boolean).join(' · ')}
              />
            ))}
          {d?.versions.map((item, i) => (
            <details key={i}>
              <summary>
                Version {i + 1} · {item.findings.length} flags
              </summary>
              <p>{item.text}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
