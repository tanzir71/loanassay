import { useState } from 'react';
import { ExtractField, AuditEvent, BranchBar, CaptureItem, PackFile, QuizOption, Tag } from '../components';
import type { Copy, Fact } from './content';
import './solutions.css';

type Props = { t: Copy };
export function SectionTitle({
  section,
  tag,
}: {
  section: { num: string; title: string; lead: string };
  tag?: string;
}) {
  return (
    <>
      <p className="lp-num sx-num">
        {section.num}
        {tag && <Tag tone="info">{tag}</Tag>}
      </p>
      <h2>{section.title}</h2>
      <p className="lp-sec__lead">{section.lead}</p>
    </>
  );
}
export function Lines({ widths, base = 100 }: { widths: number[]; base?: number }) {
  return (
    <div className="sx-lines" aria-hidden>
      {widths.map((w, i) => (
        <i style={{ width: (w / base) * 100 + '%' }} key={i} />
      ))}
    </div>
  );
}
export function FactRow({ facts }: { facts: Fact[] }) {
  return (
    <div className="sx-facts">
      {facts.map(([title, text], i) => (
        <article key={title}>
          <small>0{i + 1}</small>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}
export function InvoicePreview() {
  return (
    <div className="sx-invoice" aria-hidden>
      INVOICE<mark data-pos="1">Meghna Agro Ltd</mark>
      <Lines widths={[48, 33]} />
      <mark data-pos="2">INV-2026-0417</mark>
      <mark data-pos="3">12 Nov 2026</mark>
      {['1,20,000', '2,05,000', '98,800'].map((n, i) => (
        <div className="sx-between" key={n}>
          <Lines widths={[[90, 65, 80][i]]} />
          {n}
        </div>
      ))}
      <div className="sx-between">
        Total<mark data-pos="4">৳ 4,86,200</mark>
      </div>
      <mark data-pos="5">BIN 000123456-0101</mark>
      <Lines widths={[36, 56]} />
    </div>
  );
}
export function Fields({ rows, review = 4 }: { rows: string[][]; review?: number }) {
  return (
    <div className="sx-fields">
      {rows.map(([label, value, source], i) => (
        <ExtractField key={label} {...{ label, value, source }} state={i === review ? 'review' : 'valid'} />
      ))}
    </div>
  );
}
export function Trail({ entries }: { entries: string[][] }) {
  return (
    <div className="sx-trail">
      {entries.map(([time, event]) => (
        <AuditEvent key={time + event} {...{ time, event }} />
      ))}
    </div>
  );
}
export function IntakeSection({ t }: Props) {
  const data = t.intake;
  return (
    <section id="intake" className="lp-sec lp-sec--white">
      <SectionTitle section={data} tag={t.addOn} />
      <div
        className="sx-row sx-intake"
        role="group"
        aria-label="Sample invoice with six extracted fields and a reviewer’s audit trail"
      >
        <div className="sx-panel sx-paper" lang="en">
          <InvoicePreview />
          <small>{data.caption}</small>
        </div>
        <div className="sx-panel" lang="en">
          <div className="sx-between">
            <h3>{data.heading}</h3>
            <small>{data.summary}</small>
          </div>
          <Fields rows={data.fields} />
        </div>
        <div className="sx-stack">
          <div className="sx-panel" lang="en">
            <h3>{data.auditTitle}</h3>
            <Trail entries={data.audit} />
          </div>
          <div className="sx-panel sx-server">
            <h3>{data.server}</h3>
            {data.privacy}
            <small>{data.serverMeta}</small>
          </div>
        </div>
      </div>
      <div className="sx-chips">
        <small>{data.reads}</small>
        {data.chips.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </section>
  );
}
function Connector({ link }: { link: string[] }) {
  return (
    <div className="sx-link" aria-hidden>
      {link[0]}
      <i />
      {link[1]}
    </div>
  );
}
export function CaptureSection({ t }: Props) {
  const d = t.capture;
  return (
    <section id="capture" className="lp-sec lp-sec--ink">
      <SectionTitle section={d} tag={t.addOn} />
      <div
        className="sx-row sx-capture"
        role="group"
        aria-label="An offline Rosid checklist, sealed intake pack and matched sample case"
        lang="en"
      >
        <div className="sx-phone">
          <div>
            <div className="sx-between">
              <b>10:41</b> offline
            </div>
            <h3>{d.phone}</h3> {d.company} · 7 of 8
            <div className="sx-progress">
              <i style={{ width: '87.5%' }} />
            </div>
            {d.items.map(([title, meta], i) => (
              <CaptureItem key={title} {...{ title, meta }} state={i === 5 ? 'missing' : 'done'} />
            ))}
            <span>{d.button}</span>
          </div>
        </div>
        <Connector link={d.links[0]} />
        <div className="sx-panel sx-pack">
          <h3>{d.heading}</h3>
          <small>{d.sealed}</small>
          {d.files.map(([ext, name, meta]) => (
            <PackFile key={name} {...{ ext, name, meta }} />
          ))}
          <dl>
            {d.manifest.map(([name, detail]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Connector link={d.links[1]} />
        <div className="sx-panel sx-match">
          <small>{d.newCase}</small>
          <h3>{d.company}</h3>
          <Tag tone="green">{d.matched}</Tag>
          <Tag tone="amber">{d.missing}</Tag>
          <dl>
            {d.stats.map(([name, value]) => (
              <div className="sx-between" key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <FactRow facts={d.facts} />
    </section>
  );
}
export function QuizPreview({
  number,
  course,
  question,
  answers,
  source,
  progress = 37.5,
}: Pick<Copy['training'], 'number' | 'course' | 'question' | 'answers' | 'source'> & { progress?: number }) {
  const [answer, pick] = useState(1);
  return (
    <div className="sx-panel sx-quiz">
      <div className="sx-between">
        <small>{number}</small>
        <small>{course}</small>
      </div>
      <div className="sx-progress">
        <i style={{ width: progress + '%' }} />
      </div>
      <h3>{question}</h3>
      <div role="radiogroup" aria-label={question}>
        {answers.map((a, i) => (
          <QuizOption
            key={a}
            letter={String.fromCharCode(65 + i)}
            answer={a}
            selected={answer === i}
            choose={() => pick(i)}
            state={i === 1 ? 'correct' : 'default'}
          />
        ))}
      </div>
      <small aria-live="polite">{answer === 1 ? source : 'Review the clause and try again. ' + source}</small>
    </div>
  );
}
export function UnitBars({ units }: { units: Record<string, number> }) {
  return (
    <div className="sx-bars">
      {Object.entries(units).map(([branch, percent]) => (
        <BranchBar key={branch} {...{ branch, percent }} />
      ))}
    </div>
  );
}
export function TrainingSection({ t }: Props) {
  const d = t.training;
  return (
    <section id="training" className="lp-sec">
      <SectionTitle section={d} tag={t.addOn} />
      <div
        className="sx-row sx-training"
        lang="en"
        role="group"
        aria-label="Sample policy clause, quiz, branch results and certificate"
      >
        <div className="sx-panel sx-policy">
          <small>{d.policy}</small>
          <Lines base={252} widths={[220, 252, 180]} />
          <blockquote>
            <small>{d.sections[1]}</small>
            {d.clause}
          </blockquote>
          <Lines base={252} widths={[244, 200, 236, 160]} />
          <div className="sx-clauses">
            {d.sections.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>
        <QuizPreview {...d} />
        <div className="sx-panel sx-completion">
          <h3>{d.completion}</h3>
          <small>{d.due}</small>
          <p>
            <b>82%</b> <span>{d.count}</span>
          </p>
          <UnitBars units={d.units} />
        </div>
        <div className="sx-panel sx-cert">
          <small>{d.award}</small>
          <h3>{d.titleOnCard}</h3>
          <b>{d.person}</b>
          {d.position}
          <small>{d.score}</small>
          <small>{d.valid}</small>
        </div>
      </div>
      <p className="sx-foot">{d.footnote}</p>
    </section>
  );
}
