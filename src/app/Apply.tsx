import { useEffect, useRef, useState } from 'react';
import {
  AddressBar,
  MobileButton,
  ProductCard,
  ChecklistItem,
  ConsentField,
  CoverageBars,
  ExportFileCard,
  OfferCard,
  MonthDots,
} from '../components/retail';
import { api, go, when } from './ui';
import { pay, preview, taka, coverage, type Application } from './retailModel';
import './retail.css';

const items = ['NID front', 'NID back', 'Selfie', 'Salary or bank statement', 'What the loan is for'];
type Preview = Awaited<ReturnType<typeof preview>>;
export function Apply({ mode, token, demo = false }: { mode: string; token: string; demo?: boolean }) {
  const [a, set] = useState<Application>();
  const [error, report] = useState('');
  const [busy, wait] = useState(false);
  const [step, move] = useState(mode === 'apply' ? 1 : 5);
  const [docs, attach] = useState<(File | string)[]>([]);
  const [file, choose] = useState<File>();
  const [read, view] = useState<Preview>();
  const [consent, agree] = useState(false);
  const [contract, show] = useState(false);
  const [change, ask] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const ledger = useRef<HTMLInputElement>(null);
  const target = useRef(0);
  function next(n: number) {
    report('');
    move(n);
    window.scrollTo(0, 0);
  }
  const run = async (fn: () => Promise<void>) => {
    wait(true);
    report('');
    try {
      await fn();
    } catch (err) {
      report((err as Error).message);
    } finally {
      wait(false);
    }
  };
  const open = async () => {
    const data = await api<Application>('retail/open', { token, mode });
    set(data);
    if (mode === 'track') next(data.stage === 'Offered' ? 6 : 5);
  };
  useEffect(() => {
    run(open);
  }, [token, mode]);
  if (!a)
    return (
      <main className="apply">
        <h1>{error ? 'Application link unavailable' : 'Opening your application…'}</h1>
        {error && (
          <>
            <p role="alert">{error}</p>
            <MobileButton onClick={() => run(open)}>Try again</MobileButton>
          </>
        )}
      </main>
    );
  const rule = a.rules[a.product];
  const offer = a.offer;
  const ready = items.slice(0, 4).every((_, i) => !!docs[i]);
  const update = (values: Partial<Application>) => set({ ...a, ...values });
  function add(index: number) {
    if (demo) {
      const list = [...docs];
      list[index] = 'Sample ' + items[index];
      attach(list);
      return;
    }
    target.current = index;
    picker.current?.click();
  }
  function skip() {
    view(undefined);
    choose(undefined);
    agree(false);
    next(4);
  }
  const pickLedger = () => {
    if (!demo) {
      ledger.current?.click();
      return;
    }
    view({
      name: 'sample-ledger.csv',
      size: '412 KB',
      rows: 1486,
      months: Array.from({ length: 12 }, (_, i) => ({
        label: '2025-' + String(i + 1).padStart(2, '0'),
        days: i === 7 ? 14 : 28,
      })),
    });
    agree(false);
    next(4);
  };
  const send = () =>
    run(async () => {
      const form = new FormData();
      const values = {
        product: a.product,
        amount: a.amount,
        months: a.months,
        token,
        consent,
        ledger_consent: !!read,
      };
      for (const [key, val] of Object.entries(values)) form.set(key, String(val));
      docs.forEach((f) => form.append('documents', f));
      if (file) form.append('ledger_file', file);
      const result = await api<{ token: string }>('retail/send', form);
      const path = 'track/' + result.token;
      location.replace('#' + path);
    });
  const respond = (action: string, amount?: number) =>
    run(async () => {
      const result = await api<Application>('retail/respond', { token, action, amount });
      set(result);
      show(false);
      ask(false);
      next(result.stage === 'Offered' ? 6 : 5);
    });
  return (
    <main className="apply">
      <AddressBar
        host={demo ? 'apply.demobank.example' : location.host}
        label={demo ? 'Sample only' : 'Web app'}
      />
      <div className="spread">
        <b>{a.bank}</b>
        <code>{step < 5 ? 'Step ' + step + ' of 4' : a.ref}</code>
      </div>
      {step < 5 && (
        <div className="apply-steps">
          {[1, 2, 3, 4].map((i) => (
            <i key={i} data-active={step >= i} />
          ))}
        </div>
      )}
      {demo ? (
        <div className="spread">
          <button className="doc-link" onClick={() => go('retail')}>
            ← Bank demo
          </button>
          <small>Fictional details only</small>
        </div>
      ) : (
        <small>Evaluation only · No funds will be disbursed</small>
      )}
      {!demo && (
        <>
          <input
            ref={picker}
            type="file"
            aria-label="Add document"
            hidden
            accept=".png,.jpeg,.jpg,.pdf,.heic,.heif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > 16 * 1024 * 1024) return report('Choose a file up to 16 MB.');
              const list = [...docs];
              list[target.current] = f;
              attach(list);
              report('');
            }}
          />
          <input
            ref={ledger}
            type="file"
            aria-label="Choose Bengal Ledger CSV"
            hidden
            accept=".csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f)
                run(async () => {
                  const summary = await preview(f);
                  choose(f);
                  view(summary);
                  agree(false);
                  next(4);
                });
            }}
          />
        </>
      )}
      {step === 1 && (
        <>
          <h1>
            A wedding, a course, a big purchase.
            <br />
            Pay over {a.months} months.
          </h1>
          <section>
            <p>How much do you need?</p>
            <strong className="apply-amount">{taka(a.amount)}</strong>
            <input
              aria-label="Loan amount"
              type="range"
              min={rule.minimum}
              max={rule.maximum}
              step={1000}
              value={a.amount}
              onChange={(e) => update({ amount: +e.target.value })}
            />
            <div className="spread">
              <code>{taka(rule.minimum)}</code>
              <code>{taka(rule.maximum)}</code>
            </div>
            <div className="apply-terms">
              {rule.terms.map((n) => (
                <button key={n} aria-pressed={a.months === n} onClick={() => update({ months: n })}>
                  {n} months
                </button>
              ))}
            </div>
          </section>
          <b>Choose a loan</b>
          <div className="apply-list">
            {Object.entries(a.rules).map(([key, r]) => (
              <ProductCard
                key={key}
                selected={a.product === key}
                name={key + ' loan'}
                amount={
                  'Up to ' +
                  taka(r.maximum) +
                  ' · ' +
                  Math.min(...r.terms) +
                  ' to ' +
                  Math.max(...r.terms) +
                  ' months'
                }
                rate={r.rate + '%'}
                note={key === a.product ? 'Bengal Ledger file optional' : undefined}
                onSelect={() =>
                  update({
                    product: key,
                    amount: Math.max(r.minimum, Math.min(a.amount, r.maximum)),
                    months: r.terms.includes(a.months) ? a.months : r.terms[0],
                  })
                }
              />
            ))}
          </div>
          <section className="spread">
            <span>About this much a month</span>
            <h2>{taka(pay(a.amount, rule.rate, a.months))}</h2>
          </section>
          <MobileButton onClick={() => next(2)}>Continue</MobileButton>
        </>
      )}
      {step === 2 && (
        <>
          <h1>Your documents</h1>
          <p>
            Add the first four documents for your {a.product.toLowerCase()} loan. The files stay here until
            you send.
          </p>
          <div className="apply-list">
            {items.map((name, i) => {
              const f = docs[i];
              return (
                <section key={name}>
                  <ChecklistItem
                    title={name}
                    detail={
                      f
                        ? typeof f === 'string'
                          ? f
                          : f.name
                        : i === 4
                          ? 'Optional · A booking, admission letter or quote'
                          : demo
                            ? 'Use a sample file'
                            : 'Image or PDF · up to 16 MB'
                    }
                    state={f ? 'added' : i === 4 ? 'optional' : 'todo'}
                    onAction={() => add(i)}
                  />
                  {f && (
                    <button className="doc-link" onClick={() => add(i)}>
                      Replace
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          <section className="apply-navy">
            <code>OPTIONAL</code>
            <h2>Add your Bengal Ledger export</h2>
            <p>Provide up to twelve months of transactions for officer review.</p>
          </section>
          <MobileButton disabled={!ready} onClick={() => next(3)}>
            Continue
          </MobileButton>
          <MobileButton variant="link" onClick={() => next(1)}>
            Change loan
          </MobileButton>
        </>
      )}
      {step === 3 && (
        <>
          <h1>
            Add your
            <br />
            Bengal Ledger export.
          </h1>
          <section>
            <div className="row">
              <strong className="apply-ledger">৳</strong>
              <div>
                <h2>Bengal Ledger</h2>
                <p>Android · Works offline · Exports CSV</p>
              </div>
            </div>
            {a.ledgerUrl?.startsWith('https://') ? (
              <a className="doc-link" href={a.ledgerUrl} target="_blank" rel="noreferrer">
                Open bank-approved download ↗
              </a>
            ) : (
              <p>Ask your bank for the Android installer if you need a copy.</p>
            )}
          </section>
          <ol>
            <li>Open Bengal Ledger on Android. If you use it, the app reads bank and wallet SMS locally.</li>
            <li>Choose Export. Save a CSV covering the last 12 months.</li>
            <li>Come back here and choose the CSV file.</li>
          </ol>
          <section className="spread">
            <b>CSV, up to 12 months</b>
            <code>Bengal Ledger only</code>
          </section>
          <MobileButton disabled={busy} onClick={pickLedger}>
            {demo ? 'Use sample CSV' : 'Upload the CSV file'}
          </MobileButton>
          <MobileButton variant="link" onClick={skip}>
            Skip, use documents only
          </MobileButton>
          <button className="doc-link" onClick={() => next(2)}>
            Back to documents
          </button>
        </>
      )}
      {step === 4 && (
        <>
          <h1>{read ? 'Check your file before sending.' : 'Check your application.'}</h1>
          <p>
            {a.product} loan · {taka(a.amount)} · {a.months} months · {rule.rate}%
          </p>
          {read ? (
            <>
              <ExportFileCard name={read.name} rows={read.rows} size={read.size} onReplace={pickLedger} />
              <section className="apply-dark">
                <code>READ ON THIS PHONE</code>
                <div className="spread">
                  <h2>{read.months.length} months</h2>
                  <CoverageBars dark months={coverage(read.months)} />
                </div>
                <p>Nothing sent yet</p>
              </section>
              <b>What {a.bank} will read when you send</b>
              <ConsentField
                label="The entire CSV, including notes"
                detail="All transaction rows and account references"
              />
              <ConsentField
                label="Monthly totals and payment patterns"
                detail="The bank keeps these summaries and a file hash. It discards the raw CSV after reading."
              />
              <ConsentField shared={false} label="Your SMS inbox" detail="The browser cannot read it." />
            </>
          ) : (
            <section>
              <h2>Documents only</h2>
              <p>{docs.filter(Boolean).length} files · No Ledger data</p>
            </section>
          )}
          <label className="apply-consent">
            <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} /> I agree to
            share my documents{read ? ' and Bengal Ledger file' : ''} with {a.bank} for this application only.
          </label>
          <MobileButton disabled={!consent || busy} onClick={send}>
            {busy ? 'Sending…' : 'Send with my application'}
          </MobileButton>
          {read && (
            <MobileButton variant="link" onClick={skip}>
              Skip, use documents only
            </MobileButton>
          )}
          <button className="doc-link" onClick={() => next(2)}>
            Back to documents
          </button>
        </>
      )}
      {step === 5 && (
        <>
          <div>
            <p>{a.product} loan</p>
            <h1>
              {taka(a.amount)} for {a.months} months
            </h1>
          </div>
          <section>
            <div className="apply-timeline">
              {[
                ['Application received', when(a.received || 0)],
                ['Documents', a.verified ? 'Checked by the bank' : 'Awaiting officer checks'],
                [
                  a.ledger ? 'Bengal Ledger file received' : 'Documents only',
                  a.ledger ? a.ledger.rows + ' rows · ' + a.ledger.coverage + ' months' : 'No CSV shared',
                ],
                ['Officer review', a.stage],
                [
                  'Your offer',
                  a.stage === 'Accepted'
                    ? 'Agreement accepted'
                    : a.stage === 'Declined'
                      ? 'No offer'
                      : 'You choose whether to accept',
                ],
              ].map(([title, sub], i) => (
                <div
                  key={i}
                  data-done={i === 0 || (i === 1 && a.verified) || i === 2 || a.stage === 'Accepted'}
                >
                  <b>{title}</b>
                  <p>{sub}</p>
                </div>
              ))}
            </div>
          </section>
          {a.ledger && ['Under review', 'On hold'].includes(a.stage) && (
            <section className="spread">
              <p>Remove Ledger data before a decision</p>
              <button className="doc-link" onClick={() => respond('withdraw')}>
                Remove
              </button>
            </section>
          )}
          {!demo && (
            <p>Keep this private status link to return later. If it expires, ask your bank for a new one.</p>
          )}
          {demo && a.stage === 'Under review' ? (
            <MobileButton onClick={() => respond('simulate')}>Preview officer-confirmed offer</MobileButton>
          ) : (
            <MobileButton onClick={() => run(open)}>Refresh status</MobileButton>
          )}
        </>
      )}
      {step === 6 && offer && (
        <>
          <h1>
            Your offer
            <br />
            is ready.
          </h1>
          <OfferCard
            amount={taka(a.amount)}
            rate={offer.rate + '%'}
            months={a.months}
            monthly={taka(offer.monthly)}
            validity={'Until ' + when(offer.expires)}
          />
          <b>What the officer reviewed</b>
          <section className="stack">
            {offer.salary.length ? (
              <>
                <MonthDots months={offer.salary} label="Salary credits" />
                <MonthDots months={offer.bills} label="Bills without a late marker" />
              </>
            ) : (
              <p>Salary statement and identity documents. No Ledger file was used.</p>
            )}
            <div className="spread">
              <b>Other monthly EMIs</b>
              <b>{taka(offer.emi)}</b>
            </div>
          </section>
          {offer.expires * 1000 < Date.now() ? (
            <p>This offer has expired. Contact the bank.</p>
          ) : contract ? (
            <section className="stack">
              <h2>Review the agreement</h2>
              <p>{offer.agreement}</p>
              <MobileButton disabled={busy} onClick={() => respond('accept')}>
                I accept this agreement
              </MobileButton>
              <button className="doc-link" onClick={() => show(false)}>
                Back to offer
              </button>
            </section>
          ) : change ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                respond('change', Number(new FormData(e.currentTarget).get('amount')));
              }}
            >
              <input
                type="number"
                name="amount"
                aria-label="New amount"
                required
                min={rule.minimum}
                max={rule.maximum}
                defaultValue={a.amount}
              />
              <MobileButton>Request another review</MobileButton>
              <button type="button" className="doc-link" onClick={() => ask(false)}>
                Cancel
              </button>
            </form>
          ) : (
            <>
              <MobileButton onClick={() => show(true)}>Accept and read the agreement</MobileButton>
              <MobileButton variant="link" onClick={() => ask(true)}>
                Change amount
              </MobileButton>
            </>
          )}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
