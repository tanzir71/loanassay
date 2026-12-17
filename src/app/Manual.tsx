import { useState } from 'react';
import { api, Button, Header, go, Form, Tag, csv, money, useBank } from './ui';
import { template, useDesk } from './model';
type Preview = {
  changes: { ref: string; before: number[]; after: number[]; reason: string }[];
  errors: [number, string][];
  committed: boolean;
};

export function Manual() {
  const { reload } = useDesk(),
    { allowed, notify, publicDemo } = useBank();
  const [preview, set] = useState<Preview>();
  const canApply = preview && !preview.errors.length && preview.changes.length > 0;
  return (
    <>
      <Header title="Manual sync" path="Work" status={<Tag tone="green">No connector needed</Tag>}>
        <Button onClick={() => csv('applications.csv', template)}>Get template</Button>
        {allowed('start') && <Button onClick={() => go('bulk')}>Import new cases</Button>}
        <Button onClick={() => go('cases')}>Choose cases to export</Button>
      </Header>
      <div className="stack">
        <section className="three">
          {[
            [
              '1 · Create cases',
              'Use Bulk import for CSV, Excel or document folders. Give each application a unique external ID to prevent duplicates when a connection resumes.',
            ],
            [
              '2 · Download the queue',
              'Select cases and choose Export. Match the application_id and reference to your register. Choose Review JSON for all selected reviews, flags and mapped outcomes.',
            ],
            [
              '3 · Reconcile changes',
              'Edit amount or annual_turnover and fill in reason. Keep the IDs and revision. Calculated fields and decisions are read-only. Changed cases return to review.',
            ],
          ].map(([label, text]) => (
            <div className="panel stack" key={label}>
              <h2>{label}</h2>
              <p>{text}</p>
            </div>
          ))}
        </section>
        {allowed('edit') && (
          <section className="panel stack">
            <h2>Update from a returned file</h2>
            <Form
              submit={async (form) => {
                const result = await api<Preview>(
                  'manual/reconcile?commit=' + !!canApply,
                  publicDemo ? {} : new FormData(form),
                );
                set(result);
                if (result.committed) {
                  reload();
                  go('cases');
                  notify('Reconciled ' + result.changes.length + ' cases');
                }
              }}
            >
              <div className="row wrap">
                {publicDemo ? (
                  <p>
                    Sample return.csv · Fictional businesses have updated annual turnover. No files leave this
                    tab.
                  </p>
                ) : (
                  <input
                    name="file"
                    type="file"
                    accept=".csv,.xlsx"
                    required
                    onChange={() => set(undefined)}
                  />
                )}
                <Button variant="primary">
                  {canApply
                    ? 'Apply ' +
                      preview.changes.length +
                      (preview.changes.length === 1 ? ' change' : ' changes')
                    : publicDemo
                      ? 'Check sample return'
                      : 'Check returned file'}
                </Button>
              </div>
              {preview && (
                <>
                  <p>
                    {preview.changes.length} changes · {preview.errors.length} errors. The whole file must
                    pass before any changes are saved.
                  </p>
                  {preview.errors.length > 0 && (
                    <Button
                      type="button"
                      onClick={() => csv('sync-errors.csv', [['Row', 'Problem'], ...preview.errors])}
                    >
                      Download errors
                    </Button>
                  )}
                  {preview.errors.slice(0, 12).map(([row, message]) => (
                    <p className="error" key={row}>
                      Row {row} · {message}
                    </p>
                  ))}
                  {preview.changes.map((row) => (
                    <div className="soft" key={row.ref}>
                      {row.ref} · Amount {money(row.before[0])} → {money(row.after[0])} · Turnover{' '}
                      {money(row.before[1])} → {money(row.after[1])} · {row.reason}
                    </div>
                  ))}
                </>
              )}
            </Form>
          </section>
        )}
      </div>
    </>
  );
}
