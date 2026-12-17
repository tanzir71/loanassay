import { useState } from 'react';
import { api, useLoad, useBank, Form, Header, Button, Tag, download, go, type Modules } from './ui';

import { modelOff } from './generate';
const cards: [keyof Modules, string, string][] = [
  ['intake', 'Document intake', 'Read files, correct extracted fields and export signed batches.'],
  ['training', 'Policy training', 'Create clause-based quizzes, assign training and verify certificates.'],
  ['voice', 'Brand voice', 'Check drafts against a guide and export the approved version.'],
];
type Settings = {
  settings: { modules: Modules; [key: string]: unknown };
  versions: Record<string, number>;
  pending: { id: number; creator: string; key: string; settings: unknown }[];
  model: { model: string; enabled: boolean; allowPublic: boolean };
};
export function ModulesScreen() {
  const [data, load] = useLoad<Settings>('config/modules');
  const { route, me, notify, allowed, refresh } = useBank();
  const [draft, set] = useState<string>();
  const [last, health] = useState('');
  if (!data) return <p>Opening settings…</p>;
  const key = route[0],
    switches = key === 'modules',
    active = data.settings[key];
  const pending = data.pending.find((p) => p.key === key);
  const file = key + '.json';
  const name =
    key === 'retail_rules'
      ? 'Retail rules'
      : key === 'voice_guides'
        ? 'Style guides'
        : key === 'intake_kinds'
          ? 'Document kinds'
          : 'Modules';
  const review = async (accept: boolean) => {
    await api('team/review/' + pending!.id + '?accept=' + accept, {});
    notify(accept ? 'Published' : 'Declined');
    load();
    refresh();
    set(undefined);
  };
  return (
    <>
      <Header title={name} path="Setup" status={<Tag tone="blue">Second approval required</Tag>}>
        <Button onClick={load}>Refresh</Button>
        <Button onClick={() => download(file, JSON.stringify(active, null, 2), 'application/json')}>
          Export settings
        </Button>
      </Header>
      <div className="stack">
        {pending && (
          <div className="panel stack">
            <h2>Proposed by {pending.creator}</h2>
            <pre className="scroll">{JSON.stringify(pending.settings, null, 2)}</pre>
            {allowed('manage') && pending.creator !== me.id ? (
              <div className="row">
                <Button onClick={() => review(false)}>Decline</Button>
                <Button variant="primary" onClick={() => review(true)}>
                  Approve settings
                </Button>
              </div>
            ) : (
              <p>Waiting for a different administrator.</p>
            )}
          </div>
        )}
        <section className="panel stack">
          <h2>Current settings · v{data.versions[key]}</h2>
          <Form
            key={data.versions[key]}
            submit={async (form) => {
              const values = new FormData(form);
              const settings = switches
                ? Object.fromEntries(cards.map(([k]) => [k, values.has(k)]))
                : JSON.parse(String(values.get('json')));
              await api('config/' + key, { settings, version: data.versions[key] });
              load();
              notify('Sent for second approval');
            }}
          >
            {switches ? (
              cards.map(([k, label, description]) => (
                <label className="soft spread" key={k}>
                  <div>
                    <b>{label}</b>
                    <p>{description}</p>
                  </div>
                  <input
                    role="switch"
                    aria-label={label}
                    name={k}
                    type="checkbox"
                    defaultChecked={data.settings.modules[k]}
                    disabled={!!pending}
                  />
                </label>
              ))
            ) : (
              <>
                <p>
                  Use the current settings as a template. Import a JSON file or edit it here. Check the
                  changes before requesting approval.
                </p>
                <input
                  type="file"
                  aria-label="Import settings"
                  accept=".json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) set(await f.text());
                  }}
                />
                <textarea
                  aria-label={name}
                  name="json"
                  rows={22}
                  spellCheck={false}
                  value={draft ?? JSON.stringify(active, null, 2)}
                  onChange={(e) => set(e.target.value)}
                />
              </>
            )}
            <div>
              <Button variant="primary" disabled={!!pending}>
                Request second approval
              </Button>
            </div>
          </Form>
        </section>
        {switches && (
          <div className="panel stack">
            <div className="spread">
              <h2>Optional model server</h2>
              <Tag tone={data.model.enabled ? 'green' : 'neutral'}>
                {data.model.enabled ? data.model.model : 'Off'}
              </Tag>
            </div>
            {data.model.allowPublic && (
              <p className="notice warning">
                LLM_ALLOW_PUBLIC is enabled. The configured model can receive text outside your network.
              </p>
            )}
            <p>
              {data.model.enabled
                ? 'The model drafts questions and copy. A different person must approve them.'
                : modelOff + '. You can always write manually.'}
            </p>
            <div className="row wrap">
              <Button
                onClick={async () =>
                  health((await api<Record<string, string>>('config/health', {}))['Local model'])
                }
              >
                Check model
              </Button>
              <Button onClick={() => go('verify')}>Verification & models</Button>
              <span>{last}</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
