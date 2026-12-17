import { useState } from 'react';
import { QuizOption, BranchBar } from '../components/Solutions';
import { api, Button, Header, Tag, Form, go, download, when, useBank, useLoad } from './ui';
import { generate, modelOff } from './generate';
import './solutions.css';

type Clause = { id: string; page: number; text: string };
type Wording = { question: string; options: string[] };
type Policy = { id: string; title: string; owner: string; pages: string[]; clauses: Clause[] };
type Prompt = Wording & { bn?: Wording | null };
type Question = Prompt & {
  clause: string;
  source?: Clause;
  correct: number;
  quote?: string;
  generated?: boolean;
};
type Quiz = {
  id: string;
  title: string;
  policy: string;
  owner: string;
  revision: number;
  version: number;
  status: string;
  note?: string;
  questions: Question[];
};
type Assigned = {
  id: string;
  title: string;
  version: number;
  questions: Prompt[];
  notice?: number;
  due: string;
  passMark: number;
};
type Result = {
  feedback: { source: Clause; correct: number }[];
  score: number;
  passed: boolean;
  code?: string;
};
type Cert = {
  code: string;
  title: string;
  version: number;
  name: string;
  issued: number;
  validTo: number;
  valid: boolean;
  score: number;
};
export type School = {
  mine: Assigned[];
  quizzes: Quiz[];
  certificates: { title: string; code: string }[];
  people: { person: string; name: string; unit: string; role: string }[];
  policies: Policy[];
  completion: { person: string; title: string; unit: string; passed: boolean }[];
};
const blank = (): Wording => ({ question: '', options: ['', '', '', ''] });
const today = () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const link = (path = '') => go('training' + (path ? '/' + path : ''));
export function Training() {
  const { route, allowed, publicDemo } = useBank();
  const [data, load] = useLoad<School>('training');
  const [, view, id] = route;
  const write = allowed('train_author'),
    review = allowed('train_approve'),
    admin = write || review;
  if (!data) return <p>Loading training…</p>;
  const quiz = data.quizzes.find((q) => q.id === id);
  const policy = data.policies.find((p) => p.id === (view === 'write' ? id : quiz?.policy));
  const mine = data.mine.find((a) => a.id === id);
  return (
    <>
      <Header
        title={
          view === 'manage'
            ? 'Policy training'
            : view === 'progress'
              ? 'Completion by unit'
              : view === 'certificate'
                ? 'Certificate'
                : 'My training'
        }
        path="Learning"
      >
        <Button onClick={() => link()}>My courses</Button>
        {admin && (
          <>
            <Button onClick={() => link('manage')}>Manage quizzes</Button>
            <Button onClick={() => link('progress')}>Completion</Button>
          </>
        )}
        {write && (
          <Button
            variant="primary"
            onClick={async () => {
              const q = await api<Quiz>('training/sample', {});
              link('quiz/' + q.id);
            }}
          >
            Try the sample
          </Button>
        )}
      </Header>
      <div className="stack">
        {publicDemo && (
          <div className="soft no-print">
            Use Maker to write a quiz and Checker to review it. The sample course is already assigned to
            Maker.
          </div>
        )}
        {view === 'certificate' && id ? (
          <Certificate code={id} />
        ) : view === 'take' && mine ? (
          <Take course={mine} />
        ) : view === 'progress' && admin ? (
          <Progress data={data} />
        ) : view === 'write' && policy ? (
          <Author policy={policy} reload={load} />
        ) : view === 'quiz' && quiz ? (
          <ReviewQuiz data={data} quiz={quiz} policy={policy} reload={load} />
        ) : view === 'manage' && admin ? (
          <div className="solution-pair">
            <section className="panel stack">
              <h2>Quizzes</h2>
              {data.quizzes.map((q) => (
                <div className="soft spread" key={q.id}>
                  <div>
                    <b>
                      {q.title} · v{q.version}
                    </b>
                    <p>
                      {q.status.replace('_', ' ')} · {q.owner}
                    </p>
                  </div>
                  <Button onClick={() => link('quiz/' + q.id)}>Open quiz</Button>
                </div>
              ))}
              {!data.quizzes.length && (
                <p>{write ? 'Start with a policy or try the sample.' : 'No quizzes awaiting your review.'}</p>
              )}
            </section>
            {write && (
              <section className="panel stack">
                <h2>Policies</h2>
                {!publicDemo && (
                  <Form
                    submit={async (f) => {
                      const p = await api<Policy>('training/policies', new FormData(f));
                      link('write/' + p.id);
                    }}
                  >
                    <label>
                      Course title
                      <input name="title" required maxLength={120} />
                    </label>
                    <input name="file" type="file" accept=".pdf,.docx" required />
                    <Button>Read policy</Button>
                  </Form>
                )}
                {data.policies.map((p) => (
                  <div className="spread soft" key={p.id}>
                    <b>{p.title}</b>
                    <Button onClick={() => link('write/' + p.id)}>Write quiz</Button>
                  </div>
                ))}
              </section>
            )}
          </div>
        ) : (
          <div className="solution-pair">
            <section className="panel stack">
              <h2>Assigned to me</h2>
              {data.mine.map((a) => (
                <div key={a.id} className="soft stack">
                  <h2>{a.title}</h2>
                  <p>
                    Due {a.due} · {a.passMark}% to pass · {a.questions.length} questions
                  </p>
                  {a.notice && <Tag tone="amber">Reminder · {when(a.notice)}</Tag>}
                  <Button variant="primary" onClick={() => link('take/' + a.id)}>
                    Start quiz
                  </Button>
                </div>
              ))}
              {!data.mine.length && (
                <p>No courses assigned. {admin && 'Open Manage quizzes to get started.'}</p>
              )}
            </section>
            <section className="panel stack">
              <h2>Certificates</h2>
              {data.certificates.map((c) => (
                <Button key={c.code} onClick={() => link('certificate/' + c.code)}>
                  {c.title} · {c.code}
                </Button>
              ))}
              <Form
                submit={async (f) => {
                  const code = String(new FormData(f).get('code')).trim();
                  await api('training/certificates/' + encodeURIComponent(code));
                  link('certificate/' + encodeURIComponent(code));
                }}
              >
                <label>
                  Certificate code
                  <input required name="code" />
                </label>
                <Button>Verify certificate</Button>
              </Form>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
function Take({ course: a }: { course: Assigned }) {
  const [answers, set] = useState<number[]>(a.questions.map(() => -1));
  const [result, done] = useState<Result>();
  const [bn, toggle] = useState(false);
  return (
    <div className="solution-pair">
      <section className="panel stack">
        <div className="spread">
          <h2>{a.title}</h2>
          {a.questions.some((t) => t.bn) && (
            <Button onClick={() => toggle(!bn)}>{bn ? 'English' : 'বাংলা'}</Button>
          )}
        </div>
        {a.questions.map((v, i) => {
          const t = (bn && v.bn) || v;
          const feedback = result?.feedback[i];
          return (
            <div className="stack" key={i}>
              <small>
                QUESTION {i + 1} / {a.questions.length}
              </small>
              <h2 id={'q' + i}>{t.question}</h2>
              <div className="stack" role="radiogroup" aria-labelledby={'q' + i}>
                {t.options.map((o, j) => (
                  <QuizOption
                    key={j}
                    letter={'ABCD'[j]}
                    answer={o}
                    selected={answers[i] === j}
                    focusable={answers[i] === -1 && j === 0}
                    choose={() => set(answers.map((n, k) => (i === k ? j : n)))}
                    disabled={!!result}
                    state={feedback?.correct === j ? 'correct' : 'default'}
                  />
                ))}
              </div>
              {feedback && (
                <p className="soft">
                  Clause {feedback.source.id} · p. {feedback.source.page} · {feedback.source.text}
                </p>
              )}
            </div>
          );
        })}
        {!result && (
          <Button
            variant="primary"
            disabled={answers.includes(-1)}
            onClick={async () => done(await api<Result>('training/attempt/' + a.id, { answers }))}
          >
            Submit answers
          </Button>
        )}
      </section>
      <section className="panel stack">
        <h2>
          {result ? result.score + '% · ' + (result.passed ? 'Passed' : 'Try again') : 'Course details'}
        </h2>
        <p>
          Due {a.due} · Pass mark {a.passMark}%
        </p>
        {result?.code ? (
          <Button variant="primary" onClick={() => link('certificate/' + result.code)}>
            View certificate
          </Button>
        ) : result ? (
          <Button
            onClick={() => {
              done(undefined);
              set(answers.map(() => -1));
            }}
          >
            Retake quiz
          </Button>
        ) : (
          <p>
            Use the arrow keys to choose an answer. After submitting you can read the source clause for every
            question.
          </p>
        )}
      </section>
    </div>
  );
}
function Certificate({ code }: { code: string }) {
  const [c] = useLoad<Cert>('training/certificates/' + code);
  return c ? (
    <section className="panel stack certificate">
      <small>LOANASSAY · {c.valid ? 'VERIFIED' : 'EXPIRED'}</small>
      <h1>Certificate of completion</h1>
      <p>Issued to</p>
      <h2>{c.name}</h2>
      <p>
        {c.title} · v{c.version} · {c.score}%
      </p>
      <p>
        Issued {when(c.issued)} · Valid to {when(c.validTo)}
      </p>
      <code>{c.code}</code>
      <Button onClick={() => window.print()}>Print certificate</Button>
    </section>
  ) : (
    <p>Checking certificate…</p>
  );
}
function Progress({ data }: { data: School }) {
  const { notify } = useBank();
  const units = [...new Set(data.completion.map((r) => r.unit))];
  const remaining = new Set(data.completion.filter((r) => !r.passed).map((r) => r.person)).size;
  return (
    <section className="panel stack">
      <div className="spread">
        <h2>Assigned courses · {data.completion.length}</h2>
        <Button
          variant="primary"
          disabled={!remaining}
          onClick={async () => {
            await api('training/remind', {});
            notify('In-app reminders added');
          }}
        >
          Remind {remaining} {remaining === 1 ? 'person' : 'people'}
        </Button>
      </div>
      {units.map((u) => {
        const rows = data.completion.filter((r) => r.unit === u);
        return (
          <BranchBar
            key={u}
            branch={u}
            percent={Math.round((100 * rows.filter((r) => r.passed).length) / rows.length)}
          />
        );
      })}
      <div className="row wrap">
        {['completion', 'attempts'].map((k) => (
          <Button
            key={k}
            onClick={async () => download(k + '.csv', await api<string>('training/export/' + k))}
          >
            Export {k} CSV
          </Button>
        ))}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Staff ID</th>
              <th>Unit</th>
              <th>Course</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {data.completion.map((r, i) => (
              <tr key={i}>
                <td>{r.person}</td>
                <td>{r.unit}</td>
                <td>{r.title}</td>
                <td>{r.passed ? 'Passed' : 'Pending'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function ReviewQuiz({
  quiz: q,
  policy,
  data,
  reload,
}: {
  quiz: Quiz;
  policy?: Policy;
  data: School;
  reload: () => void;
}) {
  const { me, allowed, notify } = useBank();
  const [type, kind] = useState<'person' | 'unit' | 'role'>('person');
  const [editing, edit] = useState(false);
  const own = q.owner === me.id;
  const reviewer = allowed('train_approve') && !own;
  const act = async (action: string, values: object = {}) => {
    await api('training/quizzes/' + q.id + '/' + action, { revision: q.revision, ...values });
    reload();
    notify('Quiz updated');
  };
  if (editing && policy)
    return (
      <Author
        policy={policy}
        quiz={q}
        reload={() => {
          edit(false);
          reload();
        }}
      />
    );
  return (
    <div className="solution-pair">
      <section className="panel stack">
        <h2>
          {q.title} · v{q.version}
        </h2>
        {q.questions.map((t, i) => (
          <div className="stack soft" key={i}>
            <h2>
              {i + 1}. {t.question}
            </h2>
            {t.options.map((o, j) => (
              <span key={j}>
                {j === t.correct ? '✓ ' : ''}
                {o}
              </span>
            ))}
            {t.bn && (
              <div>
                {t.generated && <Tag tone="amber">Check translation</Tag>}
                <p>{t.bn.question}</p>
                {t.bn.options.join(' · ')}
              </div>
            )}
            <b>
              Clause {t.clause} · p. {t.source?.page}
            </b>
            <p>{t.source?.text}</p>
            {t.quote && <q>{t.quote}</q>}
          </div>
        ))}
      </section>
      <section className="panel stack">
        <h2>
          {q.status.replace('_', ' ')} · {q.owner}
        </h2>
        {q.note && <p>{q.note}</p>}
        {own && policy && ['draft', 'approved'].includes(q.status) && (
          <Button onClick={() => edit(true)}>
            {q.status === 'draft' ? 'Edit questions' : 'Create new version'}
          </Button>
        )}
        {q.status === 'draft' && own && (
          <Button variant="primary" onClick={() => act('submit')}>
            Send to Compliance
          </Button>
        )}
        {q.status === 'in_review' &&
          (reviewer ? (
            <Form
              submit={async (f) => {
                const v = new FormData(f);
                await act(String(v.get('action')), { note: v.get('note'), acceptBangla: v.has('bn') });
              }}
            >
              {q.questions.some((t) => t.bn) && (
                <label>
                  <input name="bn" type="checkbox" /> Accept Bangla translations
                </label>
              )}
              <select name="action" aria-label="Review outcome">
                <option value="approve">Approve</option>
                <option value="return">Return to author</option>
              </select>
              <textarea name="note" placeholder="Note for the author" />
              <Button variant="primary">Record review</Button>
            </Form>
          ) : (
            <p>Waiting for an independent Compliance reviewer.</p>
          ))}
        {q.status === 'approved' && (
          <Form
            submit={async (f) => {
              const v = Object.fromEntries(new FormData(f));
              await api('training/assign', { ...v, quiz: q.id, type, passMark: Number(v.passMark) });
              notify('Training assigned');
              link('progress');
            }}
          >
            <h2>Assign training</h2>
            <select aria-label="Assign by" value={type} onChange={(e) => kind(e.target.value as typeof type)}>
              <option value="person">Person</option>
              <option value="role">Role</option>
              <option value="unit">Unit</option>
            </select>
            <select name="target" aria-label="Target" required key={type}>
              {[...new Set(data.people.map((p) => p[type]).filter(Boolean))].map((v) => (
                <option key={v} value={v}>
                  {v}
                  {type === 'person' ? ' · ' + data.people.find((p) => p.person === v)?.name : ''}
                </option>
              ))}
            </select>
            <label>
              Due date
              <input type="date" name="due" defaultValue={today()} required />
            </label>
            <label>
              Pass mark (%)
              <input name="passMark" type="number" min={1} max={100} required defaultValue={80} />
            </label>
            <Button variant="primary">Assign course</Button>
          </Form>
        )}
        {q.status === 'approved' && reviewer && (
          <Button
            onClick={() => {
              if (confirm('Retire this version and close its assignments?')) act('retire');
            }}
          >
            Retire quiz
          </Button>
        )}
      </section>
    </div>
  );
}
function Author({ policy: p, quiz: q, reload }: { policy: Policy; quiz?: Quiz; reload: () => void }) {
  const { generation, notify } = useBank();
  const [selected, choose] = useState<string[]>([p.clauses[0].id]);
  const fresh = (): Question => ({ ...blank(), correct: 0, clause: p.clauses[0].id });
  const [rows, update] = useState<Question[]>(q?.questions || [fresh()]);
  const patch = (i: number, values: Partial<Question>) =>
    update(rows.map((r, j) => (i === j ? { ...r, ...values } : r)));
  const [busy, wait] = useState(false);
  return (
    <div className="solution-pair">
      <section className="panel stack">
        <h2>{p.title}</h2>
        <details>
          <summary>Source pages</summary>
          {p.pages.map((text, i) => (
            <p key={i} style={{ whiteSpace: 'pre-wrap' }}>
              p. {i + 1} · {text}
            </p>
          ))}
        </details>
        {p.clauses.map((c, i) => (
          <label className="soft" key={i}>
            {generation && (
              <input
                type="checkbox"
                checked={selected.includes(c.id)}
                onChange={(e) =>
                  choose(e.target.checked ? [...selected, c.id] : selected.filter((k) => k !== c.id))
                }
              />
            )}{' '}
            § {c.id} · p. {c.page} · {c.text}
          </label>
        ))}
        <details>
          <summary>Correct clause boundaries</summary>
          <Form
            submit={async (f) => {
              await api(
                'training/policies/' + p.id + '/clauses',
                JSON.parse(String(new FormData(f).get('clauses'))),
              );
              reload();
              notify('Clauses updated');
            }}
          >
            <textarea name="clauses" rows={15} defaultValue={JSON.stringify(p.clauses, null, 2)} />
            <Button>Save clauses</Button>
          </Form>
        </details>
        {generation ? (
          <Button
            disabled={busy || !selected.length}
            onClick={async () => {
              wait(true);
              try {
                const drafts = await generate<Question[]>('training', {
                  policy: p.id,
                  clauses: selected,
                  bangla: true,
                });
                update((old) => [...old.filter((r) => r.question.trim()), ...drafts]);
              } finally {
                wait(false);
              }
            }}
          >
            {busy ? 'Drafting…' : 'Draft from selected clauses'}
          </Button>
        ) : (
          <p>{modelOff}. You can write questions by hand.</p>
        )}
      </section>
      <section className="panel stack">
        <h2>Write questions</h2>
        <Form
          submit={async () => {
            const result = await api<Quiz>('training/quizzes', {
              id: q?.id,
              revision: q?.revision,
              policy: p.id,
              questions: rows.map(({ source, ...t }) => t),
            });
            link('quiz/' + result.id);
            reload();
          }}
        >
          {rows.map((r, i) => (
            <fieldset key={i} className="stack">
              <legend>Question {i + 1}</legend>
              <select
                value={r.clause}
                aria-label="Source clause"
                onChange={(e) => patch(i, { clause: e.target.value })}
              >
                {p.clauses.map((c, j) => (
                  <option value={c.id} key={j}>
                    § {c.id} · p. {c.page}
                  </option>
                ))}
              </select>
              <input
                aria-label="Clause quote"
                value={r.quote || ''}
                onChange={(e) => patch(i, { quote: e.target.value })}
                placeholder="Short exact quote"
                required={r.generated}
              />
              <label>
                <input
                  type="checkbox"
                  checked={!!r.bn}
                  onChange={(e) => patch(i, { bn: e.target.checked ? blank() : null })}
                />{' '}
                Include Bangla
              </label>
              {r.generated && r.bn && <Tag tone="amber">Check translation</Tag>}
              {(['en', 'bn'] as const).map((lang) => {
                const content = lang === 'en' ? r : r.bn;
                if (!content) return null;
                const change = (values: Partial<Wording>) =>
                  patch(i, lang === 'en' ? values : { bn: { ...content, ...values } });
                return (
                  <div className="stack" key={lang} lang={lang}>
                    <label>
                      {lang === 'en' ? 'Question' : 'প্রশ্ন'}
                      <input
                        required
                        value={content.question}
                        onChange={(e) => change({ question: e.target.value })}
                      />
                    </label>
                    {content.options.map((v, j) => (
                      <input
                        key={j}
                        required
                        placeholder={'Option ' + 'ABCD'[j]}
                        value={v}
                        onChange={(e) =>
                          change({ options: content.options.map((o, k) => (j === k ? e.target.value : o)) })
                        }
                      />
                    ))}
                  </div>
                );
              })}
              <label>
                Correct option
                <select value={r.correct} onChange={(e) => patch(i, { correct: +e.target.value })}>
                  {['A', 'B', 'C', 'D'].map((v, j) => (
                    <option key={v} value={j}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {rows.length > 1 && (
                <Button type="button" onClick={() => update(rows.filter((_, j) => j !== i))}>
                  Remove question
                </Button>
              )}
            </fieldset>
          ))}
          <Button type="button" onClick={() => update([...rows, fresh()])}>
            Add question
          </Button>
          <Button variant="primary">Save draft</Button>
        </Form>
      </section>
    </div>
  );
}
