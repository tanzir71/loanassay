import { useState } from 'react';
import { Button, ExtractField, FlaggedText, Logo, Tag } from '../components';
import { copy, REPO_URL } from './content';
import { industries, type IndustryPageContent as Page, type Industry, type Team } from './industries';
import { FactRow, Fields, Lines, QuizPreview, SectionTitle, Trail, UnitBars } from './Solutions';
import './landing.css';
import './industries.css';

const base = location.pathname.endsWith('iframe.html') ? '../' : import.meta.env.BASE_URL;
const home = base + '?market=BD&lang=en';
const href = (slug: Industry) => base + 'industries/' + slug + '/';
const demo = (slug: Industry) => base + 'demo/?sample=' + slug;
export function IndustryTile({ page }: { page: Page }) {
  return (
    <a className="ip-tile" href={href(page.slug)}>
      <div className="ip-mini" aria-hidden>
        {page.tile.sample.map((text) => (
          <div className="ip-dot" key={text}>
            {text}
            <Lines widths={[96]} />
          </div>
        ))}
      </div>
      <small>{page.tile.team}</small>
      <h3>{page.label}</h3>
      <p>{page.tile.body}</p>
      <b>See {page.label.toLowerCase()}　→</b>
    </a>
  );
}
export function IndustryBand({ bn = false }: { bn?: boolean }) {
  return (
    <section id="industries" className="lp-sec lp-sec--white">
      <SectionTitle
        section={
          bn
            ? {
                num: 'ব্যাংকিংয়ের বাইরেও',
                title: 'একই প্রযুক্তি, অন্য দলের জন্যও।',
                lead: 'LoanAssay ডকুমেন্ট পড়ে, নিয়ম অনুযায়ী যাচাই করে আর কে অনুমোদন করেছেন তার রেকর্ড রাখে। ঋণের ফাইল ছাড়াও এই কাজগুলো করা যায়।',
              }
            : {
                num: 'Beyond banking',
                title: 'The same engine, for other teams.',
                lead: 'LoanAssay reads documents, checks them against rules and keeps a record of who signed off. That works for more than loan files.',
              }
        }
      />
      <div className="sx-row ip-three" lang="en">
        {industries.map((page) => (
          <IndustryTile key={page.slug} page={page} />
        ))}
      </div>
    </section>
  );
}
function HeroArt({ slug }: { slug: Industry }) {
  if (slug === 'document-intake')
    return (
      <div
        className="ip-art ip-doc"
        role="group"
        aria-label="A sample agreement with its renewal clause flagged"
      >
        <div className="sx-panel">
          <small>Contract · PDF · 18 pages</small>
          <h3>Master services agreement</h3>
          <p>Harbor Logistics Ltd and Northwind Foods</p>
          {[
            'Between Harbor Logistics Ltd and Northwind Foods',
            'Starts 1 Jan 2027 and runs for 24 months',
            'Renews itself unless notice is given 60 days before',
            'Liability capped at 12 months of fees',
          ].map((text, i) => (
            <div key={text}>
              <Lines widths={[100, 88 - i * 5]} />
              <div className="ip-clause" data-review={i === 2}>
                <b>{i + 1}</b>
                {text}
              </div>
            </div>
          ))}
          <Lines widths={[90, 61]} />
        </div>
        <div className="sx-panel">
          <div className="sx-between">
            <b>Extracted fields</b>
            <small>6 fields · 1 to review</small>
          </div>
          <Fields
            rows={[
              ['Party A', 'Harbor Logistics Ltd', 'p.1 · 99%'],
              ['Party B', 'Northwind Foods', 'p.1 · 99%'],
              ['Effective date', '1 Jan 2027', 'p.2 · 98%'],
              ['Term', '24 months', 'p.2 · 97%'],
              ['Renewal', 'Auto, 60 days notice', 'p.9 · check notice'],
              ['Liability cap', '12 months of fees', 'p.14 · 96%'],
            ]}
          />
          <small>Export to the contract register · CSV · JSON · API</small>
        </div>
      </div>
    );
  if (slug === 'policy-training')
    return (
      <div
        className="ip-art ip-policy"
        role="group"
        aria-label="A data protection quiz, example certificate and completion by team"
      >
        <QuizPreview
          number="Question 2 of 8"
          course="Data protection basics"
          progress={25}
          question="A colleague asks you to email the customer list to their personal address. What do you do?"
          answers={[
            'Send it, they are on the team',
            'Decline and point them to the shared drive',
            'Send it as a password-protected file',
          ]}
          source="From policy § 3.4 · approved by Compliance"
        />
        <div className="sx-stack">
          <div className="sx-panel sx-cert">
            <small>Certificate</small>
            <h3>Data protection 2026</h3>
            <b>Farhana Akter</b>Support · Dhaka office
            <div>
              <span>
                <small>Passed</small>8 of 8
              </span>
              <span>
                <small>Valid to</small>Dec 2027
              </span>
            </div>
          </div>
          <div className="sx-panel sx-completion">
            <small>Completion · due 31 Jan</small>
            <p>
              <b>91%</b> of 120 staff
            </p>
            <UnitBars units={{ Support: 97, Sales: 92, Warehouse: 64 }} />
          </div>
        </div>
      </div>
    );
  return (
    <div
      className="ip-art ip-voice"
      role="group"
      aria-label="Sample launch post with flagged copy and editorial approval trail"
    >
      <div className="sx-panel">
        <div className="sx-between">
          <small>Launch post · draft 2</small>
          <small>LinkedIn</small>
        </div>
        <h3>Meet Ledger Sync</h3>
        <p>
          Ledger Sync is a <FlaggedText>game-changing</FlaggedText> way to close your books. It{' '}
          <FlaggedText>cuts month-end work by 70%</FlaggedText> and works with the tools your finance team
          already uses. Try it free for 30 days, then decide.
        </p>
        <div className="ip-example">
          <small>Suggested</small>“a faster way to close your books”
        </div>
        <div className="ip-tags">
          <Tag tone="amber">2 to fix</Tag>
          <Tag>Tone: plain, confident</Tag>
          <Tag>182 words</Tag>
        </div>
      </div>
      <div className="sx-stack">
        <div className="sx-panel">
          <div className="sx-between">
            <b>Voice check</b>
            <small>style guide v4</small>
          </div>
          <ExtractField label="Word we avoid" value="game-changing" source="guide § 2.1" state="review" />
          <ExtractField label="Claim" value="70% less work" source="needs a source" state="review" />
          <ExtractField label="Reading level" value="Grade 8" source="target 8" state="valid" />
        </div>
        <div className="sx-panel">
          <b>Approvals</b>
          <Trail
            entries={[
              ['09:12', 'Drafted from the launch brief'],
              ['09:40', 'Edited by Nadia, writer'],
              ['10:05', 'Waiting for Imran, editor'],
            ]}
          />
        </div>
      </div>
    </div>
  );
}
export function IndustryHero({ page: p }: { page: Page }) {
  return (
    <section className="lp-hero">
      <div>
        <p className="lp-eyebrow">{p.eyebrow}</p>
        <h1>{p.title}</h1>
        <p className="lp-lead">{p.lead}</p>
        <div className="lp-cta">
          <a className="lp-btn lp-btn--navy" href={home + '#setup'}>
            {copy.en.ctaPrimary}
          </a>
          <a className="lp-btn lp-btn--soft" href={demo(p.slug)}>
            Try the sample case
          </a>
        </div>
        <ul className="lp-chips">
          {p.badges.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
      <HeroArt slug={p.slug} />
    </section>
  );
}
function MiniFile({ name, detail }: { name: string; detail?: string }) {
  return (
    <div className="ip-file">
      <i>{name.split('.').at(-1)?.toUpperCase().slice(0, 3)}</i>
      {name}
      <small>{detail}</small>
    </div>
  );
}
export function TeamTile({ team, slug }: { team: Team; slug: Industry }) {
  return (
    <article className="ip-tile">
      <div className="ip-mini" aria-hidden>
        {slug === 'document-intake' ? (
          team.sample.map((name) => <MiniFile key={name} name={name} />)
        ) : slug === 'policy-training' ? (
          <>
            <span>{team.sample[0]}</span>
            <Lines widths={[94, 76]} />
            <p>{team.sample[1]}</p>
            <Lines widths={[75]} />
          </>
        ) : (
          team.sample.map((text, i) => (
            <div key={text}>
              {text}
              <Lines widths={[96 - 11 * i]} />
            </div>
          ))
        )}
      </div>
      <small>{team.name}</small>
      <h3>{team.title}</h3>
      <p>{team.body}</p>
      {slug !== 'policy-training' && <small>{slug === 'brand-voice' ? 'Checks' : 'Fields out'}</small>}
      <div className="ip-tags">
        {team.tags.map((tag) => (
          <Tag key={tag}>{tag}</Tag>
        ))}
      </div>
    </article>
  );
}
function FlowExamples({ slug, index }: { slug: Industry; index: number }) {
  const [notice, show] = useState('');
  const action = (label: string, feedback: string, primary = true) => (
    <>
      <Button variant={primary ? 'primary' : 'secondary'} onClick={() => show(feedback)}>
        {label}
      </Button>
      {notice && (
        <p role="status">
          {notice} <a href={demo(slug)}>Try the sample case →</a>
        </p>
      )}
    </>
  );
  if (slug === 'document-intake')
    return [
      <div className="ip-example">
        <small>Drop invoices, contracts or forms</small>
        {['invoice-0417.pdf', 'msa-harbor.pdf', 'claim-form.jpg', 'grn-week50.xlsx'].map((name, i) => (
          <MiniFile key={name} name={name} detail={['3 pages', '18 pages', '1 page', '1 sheet'][i]} />
        ))}
      </div>,
      <>
        <Fields
          rows={[
            ['Supplier', 'Meghna Agro Ltd', 'p.1 · 99%'],
            ['Total', '৳ 4,86,200', 'p.1 · sums match'],
            ['Due date', '12 Dec 2026', 'p.2 · 81%'],
          ]}
          review={2}
        />
        <Tag tone="green">Line items add up to the total</Tag>
      </>,
      <>
        <Trail
          entries={[
            ['10:02', 'Read 3 pages, 6 fields found'],
            ['10:02', 'Line items add up to the total'],
            ['10:05', 'Due date sent for review'],
            ['10:11', 'Approved by S. Karim, accounts'],
          ]}
        />
        {action('Send to ERP', 'Sample only. Export approved fields in the demo.')}
      </>,
    ][index];
  if (slug === 'policy-training')
    return [
      <QuizPreview
        question="Who should you tell if a supplier offers you a gift?"
        answers={['Nobody, if it is small', 'Your manager, through the gift register']}
        source="Passed 10 of 10 · certificate issued"
        number=""
        course=""
      />,
      <>
        <small>Anti-bribery · due 31 Jan</small>
        <UnitBars units={{ Support: 97, Sales: 92, Finance: 78, Warehouse: 54 }} />
        {action('Remind 18 people', 'This example sends no messages.', false)}
      </>,
      <>
        <Trail
          entries={[
            ['2 Jan', 'Quiz approved from policy v5'],
            ['2 Jan', 'Sent to 120 staff'],
            ['9 Jan', 'Reminder sent to 18 staff'],
            ['16 Jan', 'Report exported for the audit file'],
          ]}
        />
        {action('Export report', 'Open the sample manager view to export a report.')}
      </>,
    ][index];
  return [
    <div className="ip-example">
      <small>brief</small>Launch Ledger Sync to finance leads. Plain and confident, no hype. One post and one
      email.
    </div>,
    <>
      <Lines widths={[96, 88, 100, 77]} />
      <mark>a game-changing way to…</mark>
      <Lines widths={[94, 68]} />
    </>,
    <div className="ip-checks">
      <Tag tone="amber">Word we avoid</Tag>
      <Tag tone="amber">Claim needs a source</Tag>
      <Tag tone="green">Length fits</Tag>
      <Tag tone="green">Links work</Tag>
    </div>,
    <>
      <Trail
        entries={[
          ['10:05', 'Edited by Nadia, writer'],
          ['10:22', 'Approved by Imran, editor'],
        ]}
      />
      {action('Export approved copy', 'Open a sample to review, approve and export copy.')}
    </>,
  ][index];
}
export function FlowCard({ page, index }: { page: Page; index: number }) {
  const [label, title] = page.steps[index];
  return (
    <article className="ip-flow sx-panel">
      <small>{label}</small>
      <h3>{title}</h3>
      <FlowExamples slug={page.slug} index={index} />
    </article>
  );
}
export function IndustryPage({ page: p }: { page: Page }) {
  const [menu, toggle] = useState(false);
  return (
    <div className="lp ip" lang="en">
      <header className="lp-nav">
        <a href={home}>
          <Logo size={28} />
        </a>
        <nav
          onKeyDown={(e) => {
            if (e.key === 'Escape') toggle(false);
          }}
        >
          <button
            className="lp-menu lp-lang"
            aria-expanded={menu}
            aria-label="Menu"
            aria-controls="page-links"
            onClick={() => toggle(!menu)}
          >
            ☰
          </button>
          <div id="page-links" className="lp-links" data-open={menu}>
            <a href={home}>Banking</a>
            {industries.map((other) => (
              <a
                key={other.slug}
                href={href(other.slug)}
                aria-current={other.slug === p.slug ? 'page' : undefined}
              >
                {other.label}
              </a>
            ))}
          </div>
          <a lang="bn" className="lp-lang" href={base + '?market=BD&lang=bn#industries'}>
            বাংলা
          </a>
          <a className="lp-btn lp-btn--navy" href={REPO_URL}>
            {copy.en.nav.github}
          </a>
        </nav>
      </header>
      <main>
        <IndustryHero page={p} />
        <section className="lp-sec lp-sec--white">
          <SectionTitle section={p.first} />
          <div className="sx-row ip-four">
            {p.teams.map((team) => (
              <TeamTile key={team.name} team={team} slug={p.slug} />
            ))}
          </div>
        </section>
        <section className="lp-sec">
          <SectionTitle section={p.second} />
          <div className={'sx-row ' + (p.steps.length === 4 ? 'ip-four' : 'ip-three')}>
            {p.steps.map(([key], index) => (
              <FlowCard key={key} page={p} index={index} />
            ))}
          </div>
        </section>
        <section className="lp-sec lp-sec--ink">
          <SectionTitle section={p.third} />
          <FactRow facts={p.facts} />
        </section>
        <section className="lp-final">
          <div>
            <h2>{p.cta[0]}</h2>
            <p>{p.cta[1]}</p>
          </div>
          <div className="lp-cta">
            <a className="lp-btn lp-btn--white" href={home + '#setup'}>
              {copy.en.ctaPrimary}
            </a>
            <a className="lp-btn lp-btn--deep" href={REPO_URL}>
              {copy.en.nav.github}
            </a>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <a href={home}>
          <Logo />
        </a>
        <div>
          <span>{copy.en.footer.licence}</span>
          <span>{copy.en.footer.mock}</span>
        </div>
        <a href={base + 'storybook/'}>Storybook</a>
        <a href="https://tanziro.com">{copy.en.footer.credit}</a>
      </footer>
    </div>
  );
}
