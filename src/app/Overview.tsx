import { useState } from 'react';
import { Button, Header, Ring, Modal, api, go, csv, useBank } from './ui';
import { template, useDesk } from './model';
import check from './assets/check.svg';
import upload from './assets/upload.svg';

export const stepsList = [
  ['workspace', 'Workspace & data residency', 'Admin', ''],
  ['connector', 'Choose an intake method', 'IT · 15 min', 'connect'],
  ['products', 'Products & checklists', 'Credit policy · 10 min', 'policy'],
  ['rules', 'CIB scorecard & thresholds', 'Credit policy · 20 min', 'policy'],
  ['verify', 'Verification sources', 'IT · 15 min', 'policy'],
  ['team', 'Team & approvals', 'Admin · 5 min', 'manage'],
];
export function Overview() {
  const { steps, sample, info, me, notify, allowed } = useBank(),
    { items, reload, customize } = useDesk();
  const [share, set] = useState('');
  const next = stepsList.find(([k, , , perm]) => !steps.includes(k) && allowed(perm));
  const start = allowed('start'),
    training = sample && me.base === 'Maker' && !items.length;
  const demo = training && (
    <Button
      onClick={async () => {
        await api('sample', {});
        reload();
        go('cases');
      }}
    >
      Try sample cases
    </Button>
  );
  return (
    <>
      <Header
        title={items.length ? 'Workspace overview' : "Welcome. Let's get your first case in."}
        path={'Workspace · ' + (sample ? 'Training' : 'Shadow mode')}
      >
        {demo}
        {allowed('manage') && (
          <Button variant="ghost" onClick={customize}>
            Customize metrics
          </Button>
        )}
        {next ? (
          <Button variant="primary" onClick={() => go(next[0])}>
            Continue setup
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={() => go(start && !items.length ? 'new' : allowed('see') || start ? 'cases' : 'team')}
          >
            {start && !items.length ? 'Create case' : allowed('manage') ? 'Team & roles' : 'View cases'}
          </Button>
        )}
      </Header>
      <div className="stack">
        <section className="panel stack">
          <div className="spread">
            <div className="row">
              <Ring size={40} pct={Math.round((steps.length / 6) * 100)} />
              <div>
                <h2>{steps.length} of 6 steps done</h2>Progress saves as you go, so you can stop anytime.
              </div>
            </div>
            <Button variant="ghost" onClick={() => set('connector')}>
              Hand a step to a colleague
            </Button>
          </div>
          <div className="steps">
            {stepsList.map(([k, label, role, perm], i) => (
              <button key={k} onClick={() => (perm && allowed(perm) ? go(k) : set(k))}>
                <b className={steps.includes(k) ? 'done' : k === next?.[0] ? 'current' : ''}>
                  {steps.includes(k) ? '✓' : i + 1}
                </b>
                {label}
                <code>
                  {role}
                  {steps.includes(k) && ' · done'}
                </code>
              </button>
            ))}
          </div>
        </section>
        <div className="aside">
          <section className="panel stack">
            <div className="spread">
              <h2>Step 2 · How should applications reach LoanAssay?</h2>
              <span className="muted">Imports and exports work without a connector</span>
            </div>
            <div className="three">
              {[
                [
                  'Connect your LOS or CRM',
                  'Read applications from REST, SFTP, Salesforce, Dataverse or Twenty. Review the field mapping before you import.',
                  'IT · 15 min',
                  allowed('connect') ? 'Connect' : 'Hand off',
                ],
                [
                  'Import a file export',
                  'Upload a CSV or Excel export. Review the columns and save the mapping for the next batch.',
                  'Ops · 10 min',
                  'Get template',
                ],
                [
                  'Start by hand',
                  'Create cases from dropped files. Export a review summary for manual entry in your loan system.',
                  'No IT needed',
                  start ? 'Start now' : 'Hand off',
                ],
              ].map(([title, body, owner, cta], i) => (
                <article key={title} className={'soft method ' + (i === 1 ? 'selected' : '')}>
                  <span className="tileIcon">{['♧', '▤', '✎'][i]}</span>
                  <h3>{title}</h3>
                  <p className="grow">{body}</p>
                  <div className="spread">
                    <code>{owner}</code>
                    <Button
                      variant={i === 1 ? 'primary' : 'secondary'}
                      onClick={() =>
                        cta === 'Hand off'
                          ? set(i ? 'new' : 'connector')
                          : i === 1
                            ? csv('applications.csv', template)
                            : go(i ? 'new' : 'connector')
                      }
                    >
                      {cta}
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            <div className="row wrap">
              {[
                'Switch methods anytime',
                'Same audit trail for every method',
                'Shadow mode · nothing goes back yet',
              ].map((t) => (
                <span key={t} className="row">
                  <img src={check} alt="" />
                  {t}
                </span>
              ))}
            </div>
          </section>
          <section className="panel stack">
            <h2>How a case moves</h2>
            {[
              'Arrives',
              'Read and checked',
              'Officer reviews',
              'Second person approves',
              'Recorded in the audit log',
            ].map((s, i) => (
              <div key={s} className="row">
                <span className="tileIcon">{['↓', '✓', '✎', '✓', '⇩'][i]}</span>
                <div>
                  <b>{s}</b>
                  <p>
                    {
                      [
                        'From your LOS, a file export or a dropped file',
                        'On this server',
                        'Maker · evidence, CIB, cash flow',
                        'Checker · reasons required',
                        'Outbound delivery held in shadow mode',
                      ][i]
                    }
                  </p>
                </div>
              </div>
            ))}
          </section>
        </div>
        <div className="tiles">
          {[
            ['Tenant', info.bank + ' · SME'],
            ['Deployment', 'On-prem · ' + info.location],
            ['Model APIs', 'Offshore off · locked'],
            ['Decision mode', 'Shadow · no write-back'],
            ['Data retention', 'Operator managed'],
            ['Version', '0.1.0 · Apache-2.0'],
          ].map(([k, v]) => (
            <div className="inset" key={k}>
              <h4>{k}</h4>
              {v}
            </div>
          ))}
        </div>
        {start && (
          <div className="panel spread">
            <div className="row">
              <span className="la-drop__icon">
                <img src={upload} alt="" />
              </span>
              <div>
                <b>{items.length ? items.length + ' cases' : 'No cases yet'}</b>
                <p>
                  Drop a loan file anywhere in LoanAssay to start one, even before setup is finished. It stays
                  in shadow mode.
                </p>
              </div>
            </div>
            <div className="row">
              <Button variant="ghost" onClick={() => go('bulk')}>
                Bulk import
              </Button>
              {demo || <Button onClick={() => go('new')}>Start now</Button>}
            </div>
          </div>
        )}
      </div>
      {share && (
        <Modal title="Hand a step to a colleague" close={() => set('')}>
          <p>
            Share this link internally with a colleague who has access. Sign-in and role checks still apply.
          </p>
          <select value={share} onChange={(e) => set(e.target.value)}>
            {[...stepsList, ['new', 'Create a case', 'Maker']].map(([k, t, r]) => (
              <option key={k} value={k}>
                {t} · {r}
              </option>
            ))}
          </select>
          <input readOnly value={info.origin + '/#' + (share === 'workspace' ? 'overview' : share)} />
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(
                info.origin + '/#' + (share === 'workspace' ? 'overview' : share),
              );
              notify('Link copied');
              set('');
            }}
          >
            Copy link
          </Button>
        </Modal>
      )}
    </>
  );
}
