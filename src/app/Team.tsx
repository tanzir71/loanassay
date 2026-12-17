import { useState } from 'react';
import { PermissionCell, type Access } from '../components';
import {
  api,
  useBank,
  useLoad,
  go,
  when,
  colour,
  Button,
  Tag,
  Header,
  Field,
  Form,
  Modal,
  csv,
  money,
  type Staff,
  type Role,
} from './ui';
type Change = { id: number; kind: string; target: string; creator: string; body: Role & { staff?: Staff } };
type Directory = {
  users: Staff[];
  roles: Record<string, Role>;
  templates: Record<string, Role>;
  rules: Record<string, string>;
  previous: Record<string, Role>;
  changes: Change[];
};
const baseRoles = [
  'Branch uploader',
  'Maker',
  'Checker',
  'Auditor',
  'Admin',
  'Training author',
  'Compliance reviewer',
  'Writer',
  'Editor',
];
const marker = (name: string) => <i className="dot" style={{ background: colour(name) }} />;
const descriptions: Record<string, string> = {
  Admin: 'Setup, users, connectors',
  Maker: 'Builds and scores cases',
  Checker: 'Approves up to a limit',
  'Branch uploader': 'Files for own branch',
  Auditor: 'Read-only review',
  'Training author': 'Writes quizzes and assigns training',
  'Compliance reviewer': 'Reviews quizzes and completion',
  Writer: 'Drafts and checks copy',
  Editor: 'Reviews and exports approved copy',
};
export function Team() {
  const [directory, showDirectory] = useState(false);
  const [data, load] = useLoad<Directory>('team');
  const { route, me, notify, refresh } = useBank();
  const [edit, set] = useState<Staff | null>(),
    [password, show] = useState('');
  const [base, choose] = useState('Checker'),
    [roleModal, create] = useState(false),
    [compare, toggle] = useState(false);
  const [role, select] = useState('Branch uploader'),
    [method, sign] = useState('Local');
  if (!data) return <small>Loading team…</small>;
  const { users, roles, changes, rules, previous } = data;
  const names = Object.keys(roles),
    keys = Object.keys(rules);
  const request = async (kind: string, target: string, body = {}) => {
    await api('team/change', { kind, target, ...body });
    load();
    set(undefined);
    create(false);
    notify('Waiting for another admin to review');
  };
  const review = async (id: number, accept: boolean) => {
    const r = await api<{ password: string }>('team/review/' + id + '?accept=' + accept, {});
    if (r.password) show(r.password);
    load();
    refresh();
  };
  const matrix = route[0] === 'roles';
  return (
    <>
      <Header
        path="Setup · Team & roles"
        title={matrix ? 'Roles and permissions' : 'Team and access'}
        status={
          <Tag tone="blue">
            {matrix ? 'Changes need a second admin' : users.length + ' people · ' + names.length + ' roles'}
          </Tag>
        }
      >
        {matrix ? (
          <>
            <Button variant="ghost" onClick={() => go('team')}>
              Team
            </Button>
            <Button onClick={() => toggle(!compare)}>
              {compare ? 'Current version' : 'Compare with last version'}
            </Button>
            <Button variant="primary" onClick={() => create(true)}>
              New role
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => showDirectory(true)}>
              Sync from directory
            </Button>
            <Button variant="ghost" onClick={() => go('roles')}>
              Roles and permissions
            </Button>
            <Button
              onClick={() =>
                csv('staff.csv', [
                  ['Name', 'Staff ID', 'Role', 'Branch', 'Unit', 'Sign-in', 'Status'],
                  ...users.map((u) => [u.name, u.id, u.role, u.branch, u.unit || '', u.method, u.state]),
                ])
              }
            >
              Export list
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                set(null);
                select('Branch uploader');
                sign('Local');
              }}
            >
              Add user
            </Button>
          </>
        )}
      </Header>
      {directory && (
        <DirectorySync
          close={() => showDirectory(false)}
          done={() => {
            showDirectory(false);
            load();
            notify('Directory proposals ready for second approval');
          }}
        />
      )}
      {!!changes.length && (
        <div className="panel stack" style={{ marginBottom: 12 }}>
          <h2>Awaiting second admin</h2>
          {changes.map((c) => (
            <div className="spread soft" key={c.id}>
              <div>
                <b>
                  {c.kind} · {c.target}
                </b>{' '}
                · requested by {c.creator}
                {c.body.staff && (
                  <p>
                    {c.body.staff.name} · {c.body.staff.email} · {c.body.staff.role} · {c.body.staff.branch} ·{' '}
                    {c.body.staff.unit} · {c.body.staff.method}
                  </p>
                )}
                {c.kind === 'role' && (
                  <details>
                    <summary>
                      Review permissions · {c.body.base} · ৳ {money(c.body.limit)}
                    </summary>
                    {keys.map((k) => (
                      <p key={k}>
                        {rules[k]} · {c.body.permissions[k]}
                      </p>
                    ))}
                  </details>
                )}
              </div>
              {c.creator !== me.id && (
                <div className="row">
                  <Button onClick={() => review(c.id, false)}>Decline</Button>
                  <Button variant="primary" onClick={() => review(c.id, true)}>
                    Approve
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {password && (
        <Modal title="One-time password" close={() => show('')}>
          <code>{password}</code>
          <p>Shown once. Hand it over in person. Expires in 24 hours.</p>
          <Button onClick={() => show('')}>Done</Button>
        </Modal>
      )}
      {matrix ? (
        <div className="aside" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(220px, 28%)' }}>
          <section className="panel flush scroll">
            <table>
              <thead>
                <tr>
                  <th>Permission</th>
                  {names.map((n) => (
                    <th key={n}>
                      {marker(roles[n].base)}
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys.map((k, i) => (
                  <tr key={k}>
                    <td>
                      {[0, 7, 9].includes(i) && <h4>{i === 0 ? 'Cases' : i === 7 ? 'Data' : 'Setup'}</h4>}
                      {rules[k]}
                    </td>
                    {names.map((n) => (
                      <td key={n} align="center">
                        <PermissionCell access={roles[n].permissions[k]} color={colour(roles[n].base)} />
                        {compare && previous[n]?.permissions[k] !== roles[n].permissions[k] && (
                          <small> was {previous[n]?.permissions[k] || 'absent'}</small>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="inset">■ Full　◧ Scoped to branch, own cases or approval limit　□ No access</p>
          </section>
          <div className="stack">
            <div className="panel stack">
              <h2>Approval limits</h2>
              {names
                .filter((n) => roles[n].permissions.approve !== 'none')
                .map((n) => (
                  <div key={n}>
                    <div className="spread">
                      {n}
                      <code>৳ {money(roles[n].limit)}</code>
                    </div>
                    <progress value={roles[n].limit} max={20000000} />
                  </div>
                ))}
              <small>Escalate amounts above the checker limit to committee.</small>
            </div>
            <div className="panel stack">
              <h2>Separation of duties</h2>
              {[
                'A maker cannot approve their case.',
                'Admins configure the workspace and cannot decide cases.',
                'Another admin reviews every access change.',
                'Accounts lock after 60 days of inactivity.',
              ].map((t) => (
                <p key={t} style={{ borderLeft: '3px solid var(--navy)', paddingLeft: 8 }}>
                  {t}
                </p>
              ))}
            </div>
          </div>
          {roleModal && (
            <Modal drawer title="Duplicate a role" close={() => create(false)}>
              <Form
                submit={async (f) => {
                  const fields = Object.fromEntries(new FormData(f));
                  await request('role', String(fields.title), {
                    base,
                    permissions: Object.fromEntries(keys.map((k) => [k, fields[k]])),
                    limit: Number(fields.limit || 0),
                  });
                }}
              >
                <Field label="Parent role">
                  <select value={base} onChange={(e) => choose(e.target.value)}>
                    {baseRoles.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Role name">
                  <input name="title" required placeholder="New or existing custom role" />
                </Field>
                {base === 'Checker' && (
                  <Field label="Approval limit ৳">
                    <input type="number" name="limit" min={0} required defaultValue={5000000} />
                  </Field>
                )}
                <div key={base} className="stack">
                  {keys.map((k) => {
                    const levels: Access[] = ['none', 'scoped', 'full'];
                    const max = data.templates[base].permissions[k];
                    return max === 'none' ? null : (
                      <label key={k} className="spread">
                        {rules[k]}
                        <select style={{ width: 100 }} name={k} defaultValue={max}>
                          {levels.slice(0, levels.indexOf(max) + 1).map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                  {keys
                    .filter((k) => data.templates[base].permissions[k] === 'none')
                    .map((k) => (
                      <input key={k} type="hidden" name={k} value="none" />
                    ))}
                </div>
                <Button variant="primary">Submit for approval</Button>
              </Form>
            </Modal>
          )}
        </div>
      ) : (
        <div
          className="grid"
          style={{ gridTemplateColumns: edit === undefined ? '1fr' : 'minmax(0,1fr) min(376px, 100%)' }}
        >
          <div className="stack">
            <div
              className="grid"
              style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 6 }}
            >
              {names.map((n) => {
                const count = users.filter((u) => u.role === n).length;
                return (
                  <div className="panel" key={n}>
                    <div className="spread">
                      <h1>{count}</h1>
                      <span style={{ color: colour(roles[n].base) }}>{'▮'.repeat(Math.min(count, 8))}</span>
                    </div>
                    <b style={{ color: colour(roles[n].base) }}>{n}</b>
                    <div>
                      <small>{descriptions[roles[n].base]}</small>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="panel flush scroll">
              <table>
                <thead>
                  <tr>
                    {['Name', 'Staff ID', 'Role', 'Branch scope', 'Sign-in', 'Last active', 'Status'].map(
                      (k) => (
                        <th key={k}>{k}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <button
                          onClick={() => {
                            set(u);
                            select(u.role);
                            sign(u.method);
                          }}
                        >
                          {u.name}
                        </button>
                      </td>
                      <td>
                        <code>{u.id}</code>
                      </td>
                      <td>
                        {marker(roles[u.role].base)}
                        {u.role}
                      </td>
                      <td>{u.branch === '*' ? 'All branches' : u.branch}</td>
                      <td>{u.method === 'Local' ? 'Local + MFA' : 'SSO'}</td>
                      <td>{when(u.last)}</td>
                      <td>
                        <Tag tone={u.state === 'Active' ? 'green' : u.state === 'Locked' ? 'red' : 'blue'}>
                          {u.state}
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {edit !== undefined && (
            <div
              className="panel stack"
              key={edit?.id || 'new'}
              onKeyDown={(e) => {
                if (e.key === 'Escape') set(undefined);
              }}
            >
              <div className="spread">
                <h2>{edit ? 'Change access' : 'Add a user manually'}</h2>
                <button onClick={() => set(undefined)}>Esc ×</button>
              </div>
              <small>For branch staff, directory users or external auditors.</small>
              <Form
                submit={async (f) => {
                  const staff = { ...Object.fromEntries(new FormData(f)), role, method };
                  await request(edit ? 'access' : 'invite', String(new FormData(f).get('id')), { staff });
                }}
              >
                <Field label="Full name">
                  <input name="name" required defaultValue={edit?.name} readOnly={!!edit} />
                </Field>
                <div className="two">
                  <Field label="Staff ID">
                    <input required name="id" defaultValue={edit?.id} readOnly={!!edit} />
                  </Field>
                  <Field label="Mobile">
                    <input name="mobile" readOnly={!!edit} />
                  </Field>
                </div>
                <Field label="Work email">
                  <input type="email" required name="email" defaultValue={edit?.email} readOnly={!!edit} />
                </Field>
                <small>Role</small>
                <div className="row wrap">
                  {names.map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={role === n ? 'primary' : 'secondary'}
                      onClick={() => select(n)}
                    >
                      {marker(roles[n].base)}
                      {n}
                    </Button>
                  ))}
                </div>
                <Field label="Branch codes · comma separated or * for all">
                  <input name="branch" required placeholder="0207" defaultValue={edit?.branch} />
                </Field>
                <Field label="Unit (optional)">
                  <input name="unit" maxLength={100} defaultValue={edit?.unit} />
                </Field>
                <div className="row wrap">
                  {['SSO', 'Local'].map((m) => (
                    <Button
                      type="button"
                      disabled={!!edit}
                      key={m}
                      variant={method === m ? 'primary' : 'secondary'}
                      onClick={() => sign(m)}
                    >
                      {m === 'Local' ? 'Password + authenticator' : 'Bank SSO'}
                    </Button>
                  ))}
                </div>
                <div className="soft">
                  <b>This person can</b>
                  {keys
                    .filter((k) => roles[role].permissions[k] !== 'none')
                    .map((k) => (
                      <p key={k}>
                        ✓ {rules[k]} {roles[role].permissions[k] === 'scoped' && '· scoped'}
                      </p>
                    ))}
                </div>
                <Button variant="primary">
                  {edit ? 'Change access' : 'Create user'} · second admin approves
                </Button>
              </Form>
              {edit && (
                <div className="row">
                  {edit.method === 'Local' && (
                    <Button onClick={() => request('reset', edit.id)}>Reset access</Button>
                  )}
                  <Button onClick={() => request(edit.state === 'Locked' ? 'unlock' : 'lock', edit.id)}>
                    {edit.state === 'Locked' ? 'Unlock' : 'Lock'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function DirectorySync({ close, done }: { close: () => void; done: () => void }) {
  const [preview, set] = useState<{ staff: Staff; kind: string }[]>();
  return (
    <Modal title="Sync from directory" close={close}>
      <p>
        Choose a directory export in CSV or Excel. New SSO users and role or branch changes require a second
        administrator. Missing users stay unchanged.
      </p>
      <Button onClick={() => csv('directory.csv', [['id', 'name', 'email', 'role', 'branch', 'unit']])}>
        Download directory template
      </Button>
      <Form
        submit={async (f) => {
          const result = await api<{ staff: Staff; kind: string }[]>(
            'team/directory?commit=' + !!preview,
            new FormData(f),
          );
          if (preview) done();
          else set(result);
        }}
      >
        <input type="file" name="file" accept=".csv,.xlsx" required onChange={() => set(undefined)} />
        {preview && (
          <>
            <b>{preview.length} proposed changes</b>
            {preview.map(({ kind, staff }) => (
              <div key={staff.id} className="spread">
                {kind} · {staff.id} · {staff.name}
                <code>
                  {staff.role} · {staff.branch} · {staff.unit}
                </code>
              </div>
            ))}
          </>
        )}
        <Button variant="primary" disabled={preview?.length === 0}>
          {preview ? 'Request second approval' : 'Preview changes'}
        </Button>
      </Form>
    </Modal>
  );
}
