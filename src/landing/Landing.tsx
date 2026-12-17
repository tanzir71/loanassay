import { useEffect, useRef, useState } from 'react';
import { Logo, Button, CheckRow } from '../components';
import { REPO_URL, type Locale } from './content';
import { markets, regional, type Region } from './markets';
import { demoLabels } from './demoLabels';
import './landing.css';
import { IntakeSection, CaptureSection, TrainingSection } from './Solutions';
import { IndustryBand } from './IndustryPage';

const POINT_COLORS = ['var(--la-navy)', 'var(--la-teal)', 'var(--la-teal)', 'var(--la-green)'];
const STEP_COLORS = ['#01295f', '#01295f', '#0b7a87', '#0b7a87', '#0b7a87', '#c98a14', '#1a7f52', '#1a7f52'];
const PHASE_COLORS = ['#01295f', '#0b7a87', '#c98a14', '#1a7f52'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Small visuals for the three problem cards. */
function ProblemViz({ kind, region }: { kind: number; region: Region }) {
  const bn = region.language === 'bn';
  if (region.code !== 'BD') {
    const { t, amount } = regional(region);
    const values = [1200000, 3100000, 5800000];
    if (kind === 0)
      return (
        <div className="lp-viz" aria-hidden>
          {[612450, 1032450, 822450, 758450].map((v, i) => (
            <div key={v} className={'lp-viz__row ' + (i === 1 ? 'is-hi' : '')}>
              <span>{[15, 18, 21, 26][i]}/11</span>
              <b>{amount(v)}</b>
            </div>
          ))}
        </div>
      );
    if (kind === 1)
      return (
        <div className="lp-viz" aria-hidden>
          {t.docs.slice(0, 4).map((d, i) => (
            <div className="lp-viz__row" key={d.en}>
              {d.bn}
              <i style={{ background: ['#1a7f52', '#1a7f52', '#c98a14', '#b42318'][i] }} />
            </div>
          ))}
        </div>
      );
    return (
      <div className="lp-viz" aria-hidden>
        {values.map((v, i) => (
          <div key={v} className="lp-viz__bar">
            <div>
              {t.docs[[1, 3, 4][i]].en}
              <b>{amount(v)}</b>
            </div>
            <em style={{ width: v / 58000 + '%', background: ['#c4cbd3', '#0b7a87', '#b42318'][i] }} />
          </div>
        ))}
      </div>
    );
  }
  if (kind === 0) {
    const rows: [string, string, boolean][] = [
      [bn ? '১৫ নভেম্বর' : '15 Nov', bn ? '৬,১২,৪৫০' : '6,12,450', false],
      [bn ? '১৮ নভেম্বর' : '18 Nov', bn ? '১০,৩২,৪৫০' : '10,32,450', true],
      [bn ? '২১ নভেম্বর' : '21 Nov', bn ? '৮,২২,৪৫০' : '8,22,450', false],
      [bn ? '২৬ নভেম্বর' : '26 Nov', bn ? '৭,৫৮,৪৫০' : '7,58,450', false],
    ];
    return (
      <div className="lp-viz" aria-hidden="true">
        {rows.map(([d, v, hi]) => (
          <div key={d} className={hi ? 'lp-viz__row is-hi' : 'lp-viz__row'}>
            <span>{d}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
    );
  }
  if (kind === 1) {
    const rows: [string, string][] = [
      [bn ? 'আরজেএসসি সনদের স্বাক্ষর' : 'RJSC certificate signature', '#1a7f52'],
      [bn ? 'খতিয়ানের কিউআর কোড' : 'Land record QR payload', '#1a7f52'],
      [bn ? 'নিরীক্ষিত হিসাবের ডিভিএস কোড' : 'Audited accounts DVS code', '#c98a14'],
      [bn ? 'ট্রেড লাইসেন্স রেজিস্টার' : 'Trade licence register', '#b42318'],
    ];
    return (
      <div className="lp-viz" aria-hidden="true">
        {rows.map(([l, c]) => (
          <div key={l} className="lp-viz__row">
            <span>{l}</span>
            <i style={{ background: c }} />
          </div>
        ))}
      </div>
    );
  }
  const bars: [string, string, number, string][] = [
    [bn ? 'এনবিআর রিটার্ন' : 'NBR return', bn ? '৳ ১.২ কোটি' : '৳ 1.2 cr', 21, '#c4cbd3'],
    [bn ? 'ব্যাংক স্টেটমেন্ট' : 'Statements', bn ? '৳ ৩.১ কোটি' : '৳ 3.1 cr', 54, '#0b7a87'],
    [bn ? 'নিরীক্ষিত হিসাব' : 'Audited', bn ? '৳ ৫.৮ কোটি' : '৳ 5.8 cr', 100, '#b42318'],
  ];
  return (
    <div className="lp-viz" aria-hidden="true">
      {bars.map(([l, v, w, c]) => (
        <div key={l} className="lp-viz__bar">
          <div>
            <span>{l}</span>
            <b>{v}</b>
          </div>
          <em style={{ width: `${w}%`, background: c }} />
        </div>
      ))}
    </div>
  );
}

type LandingProps = {
  initialLocale?: Locale;
  market?: Region;
  selectMarket?: (region?: Region) => void;
  automatic?: boolean;
  libraryUrl?: string;
};

export function Landing({
  initialLocale = 'en',
  market,
  selectMarket,
  automatic,
  libraryUrl = `${import.meta.env.BASE_URL}storybook/`,
}: LandingProps) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [copied, setCopied] = useState(false);
  const prompt = useRef<HTMLPreElement>(null);
  const region = market || { code: 'BD', language: locale };
  const { code, language } = region;
  const showAddOns = code === 'BD' && (language === 'en' || language === 'bn');
  const [menu, setMenu] = useState(false);
  const demoUrl =
    (selectMarket ? import.meta.env.BASE_URL : '../') + 'demo/?market=' + code + '&lang=' + language;
  const [demoLabel] = demoLabels(language);
  const { t, promptText, amount } = regional(region);
  const local = markets[code][1],
    nextLocale = language === 'en' ? local : 'en';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
    } catch {
      // A browser may deny clipboard access in an embedded preview.
      if (!prompt.current) return;
      window.getSelection()?.selectAllChildren(prompt.current);
      if (document.execCommand('copy')) {
        window.getSelection()?.removeAllRanges();
        setCopied(true);
      }
    }
  }

  return (
    <div
      className={'lp ' + (code !== 'BD' ? 'regional' : '')}
      lang={language}
      dir={['ur', 'ar'].includes(language) ? 'rtl' : 'ltr'}
    >
      <header className="lp-nav">
        <Logo size={28} />
        <nav
          onKeyDown={(e) => {
            if (e.key === 'Escape') setMenu(false);
          }}
        >
          <button
            type="button"
            className="lp-menu lp-lang"
            aria-expanded={menu}
            aria-controls="home-links"
            onClick={() => setMenu(!menu)}
            aria-label={language === 'bn' ? 'মেনু' : 'Menu'}
          >
            ☰
          </button>
          <div className="lp-links" id="home-links" data-open={menu} onClick={() => setMenu(false)}>
            <a href="#how">{t.nav.how}</a>
            {showAddOns && <a href="#retail">{t.nav.retail}</a>}
            <a href="#evidence">{t.nav.evidence}</a>
            <a href="#screens">{t.nav.screens}</a>
            {showAddOns && (
              <>
                <a href="#intake">{t.nav.solutions}</a>
                <a href="#industries">{t.nav.industries}</a>
              </>
            )}
            <a href="#setup">{t.nav.setup}</a>
            <a href="#roadmap">{t.nav.roadmap}</a>
          </div>
          {selectMarket && (
            <select
              className="lp-lang country"
              aria-label="Country or region"
              title="Country or region · automatic selection uses country.is"
              value={automatic ? 'auto' : code}
              onChange={(e) => {
                const c = e.target.value;
                selectMarket(c === 'auto' ? undefined : { code: c, language: markets[c][1] });
              }}
            >
              <option value="auto">Auto · {code}</option>
              {Object.entries(markets)
                .sort((a, b) => a[1][0].localeCompare(b[1][0]))
                .map(([k, [label]]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
            </select>
          )}
          {local !== 'en' && (
            <button
              className="lp-lang"
              lang={nextLocale}
              onClick={() => {
                if (selectMarket) selectMarket({ code, language: nextLocale });
                else setLocale(locale === 'en' ? 'bn' : 'en');
              }}
            >
              {t.nav.lang}
            </button>
          )}
          <a className="lp-btn lp-btn--navy" href={REPO_URL}>
            {t.nav.github}
          </a>
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero__text">
            <p className="lp-eyebrow">{t.eyebrow}</p>
            <h1>{t.title}</h1>
            <p className="lp-lead">{t.lead}</p>
            <div className="lp-cta">
              <a className="lp-btn lp-btn--navy lp-demo" href={demoUrl}>
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16">
                  <path
                    d="M3.5 2v12l10-6z"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeLinejoin="round"
                  />
                </svg>
                {demoLabel}
              </a>
              <a className="lp-btn lp-btn--soft" href="#setup">
                {t.ctaPrimary}
              </a>
            </div>
            <ul className="lp-chips">
              {t.chips.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="lp-hero__art" aria-hidden="true">
            <img
              src={`${import.meta.env.BASE_URL}screens/D2-case-overview-risk.png`}
              width="1296"
              height="810"
              fetchPriority="high"
              alt=""
            />
            <div className="lp-verdict">
              <div>
                <strong>{language === 'bn' ? '৩৪' : '34'}</strong>
                <span>
                  {language === 'bn'
                    ? 'সত্যতা যাচাই · উচ্চ ঝুঁকি'
                    : code === 'BD'
                      ? 'Authenticity · high risk'
                      : t.problem.cards[0].title}
                </span>
              </div>
              <p>
                {language === 'bn' ? (
                  '১৫ নভেম্বরের সমাপনী স্থিতি ৳ ৬,১২,৪৫০। ১৮ নভেম্বরের স্টেটমেন্টে অতিরিক্ত ৳ ৪,২০,০০০ দেখা যায়, যা ব্যাংকের রেকর্ডে নেই।'
                ) : code === 'BD' ? (
                  '15 Nov closes at ৳ 6,12,450. 18 Nov adds ৳ 4,20,000 the issuer never recorded.'
                ) : (
                  <bdi dir="ltr">
                    15/11 · {amount(612450)} → 18/11 · +{amount(420000)}
                  </bdi>
                )}
              </p>
              <code>content.balance_break</code>
            </div>
          </div>
        </section>

        <section className="lp-docs">
          <p>{t.docsLabel}</p>
          <ul>
            {t.docs.map((d) => (
              <li key={d.en}>
                <b>{d.en}</b>
                <span lang={code === 'BD' ? 'bn' : language}>{d.bn}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-sec lp-sec--white">
          <p className="lp-num">{t.problem.num}</p>
          <h2>{t.problem.title}</h2>
          <p className="lp-sec__lead">{t.problem.lead}</p>
          <div className="lp-grid lp-grid--3">
            {t.problem.cards.map((c, i) => (
              <article key={c.title} className="lp-card">
                <ProblemViz kind={i} region={region} />
                <h3>{c.title}</h3>
                <p>{c.body}</p>
                <small>{c.tag}</small>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="lp-sec">
          <p className="lp-num">{t.how.num}</p>
          <h2>{t.how.title}</h2>
          <ol className="lp-steps">
            {t.how.steps.map((s, i) => (
              <li key={s.title}>
                <em style={{ background: STEP_COLORS[i] }} />
                <span>{pad(i + 1)}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {showAddOns && (
          <section id="retail" className="lp-sec lp-sec--tint">
            <p className="lp-num">{t.retail.num}</p>
            <h2>{t.retail.title}</h2>
            <p className="lp-sec__lead">{t.retail.lead}</p>
            <div className="lp-retail">
              <div className="lp-retail__phones">
                {t.retail.phones.map((p) => (
                  <img key={p.src} src={p.src} alt={p.alt} loading="lazy" />
                ))}
              </div>
              <div className="lp-retail__side">
                <ul className="lp-retail__points">
                  {t.retail.points.map((p, i) => (
                    <li key={p.title}>
                      <em style={{ background: POINT_COLORS[i] }} />
                      <div>
                        <h3>{p.title}</h3>
                        <p>{p.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="lp-retail__checks">
                  <header>
                    <b>{t.retail.checksTitle}</b>
                    <span>{t.retail.checksMeta}</span>
                  </header>
                  {t.retail.checks.map((c) => (
                    <CheckRow key={c.title} title={c.title} detail={c.detail} status={c.tone} />
                  ))}
                </div>
                <p className="lp-retail__note">{t.retail.note}</p>
                <div className="lp-cta">
                 <a className="lp-btn lp-btn--navy" href={demoUrl+'&sample=applicant'}>{language==='bn'?'আবেদন করে দেখুন':'Try the applicant demo'} →</a>
                 <a className="lp-btn lp-btn--soft" href={demoUrl+'&sample=retail'}>{language==='bn'?'ব্যাংকের ডেমো':'See the bank queue'}</a>
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="evidence" className="lp-sec lp-sec--white">
          <p className="lp-num">{t.models.num}</p>
          <h2>{t.models.title}</h2>
          <div className="lp-models">
            <div className="lp-models__stats">
              {t.models.stats.map((s) => (
                <div key={s.value}>
                  <strong>{s.value}</strong>
                  <p>{s.body}</p>
                </div>
              ))}
            </div>
            <div className="lp-summary">
              <header>
                <b>{t.models.summaryTitle}</b>
                <span>{t.models.summaryMeta}</span>
              </header>
              {t.models.lines.map((l) => (
                <div key={l.ev} className="lp-summary__line">
                  <p>{l.text}</p>
                  <code>{l.ev}</code>
                </div>
              ))}
              <footer>{t.models.summaryFoot}</footer>
            </div>
          </div>
        </section>

        <section id="screens" className="lp-sec">
          <p className="lp-num">{t.screens.num}</p>
          <h2>{t.screens.title}</h2>
          <p className="lp-sec__lead">
            {t.screens.lead}{' '}
            <a className="lp-inline-demo" href={demoUrl}>
              {demoLabel}
            </a>
          </p>
          <div className="lp-grid lp-grid--2">
            {t.screens.items.map((s) => (
              <figure key={s.title} className="lp-shot">
                <div>
                  <img src={s.src} alt={s.title} loading="lazy" />
                </div>
                <figcaption>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {showAddOns && (
          <>
            <IntakeSection t={t} />
            <CaptureSection t={t} />
            <TrainingSection t={t} />
          </>
        )}
        <section id="setup" className="lp-sec lp-sec--ink">
          <p className="lp-num">{t.setup.num}</p>
          <h2>{t.setup.title}</h2>
          <p className="lp-sec__lead">{t.setup.lead}</p>
          <div className="lp-setup">
            <ol>
              {t.setup.steps.map((s, i) => (
                <li key={s.title}>
                  <span>{pad(i + 1)}</span>
                  <div>
                    <b>{s.title}</b>
                    <p>{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="lp-prompt">
              <header>
                <i />
                <i />
                <i />
                <span>setup-prompt.txt</span>
                <Button variant="primary" aria-live="polite" onClick={copyPrompt}>
                  {copied ? t.setup.copied : t.setup.copy}
                </Button>
              </header>
              <pre lang="en" dir="ltr" ref={prompt}>
                {promptText}
              </pre>
            </div>
          </div>
        </section>

        <section id="roadmap" className="lp-sec lp-sec--white">
          <p className="lp-num">{t.roadmap.num}</p>
          <h2>{t.roadmap.title}</h2>
          <div className="lp-grid lp-grid--4">
            {t.roadmap.phases.map((p, i) => (
              <article key={p.phase} className="lp-card lp-card--phase">
                <em style={{ background: PHASE_COLORS[i] }} />
                <small>{p.phase}</small>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
        </section>

        {showAddOns && <IndustryBand bn={language === 'bn'} />}
        <section className="lp-final">
          <div>
            <h2>{t.cta.title}</h2>
            <p>{t.cta.body}</p>
          </div>
          <div className="lp-cta">
            <a className="lp-btn lp-btn--white" href="#setup">
              {t.ctaPrimary}
            </a>
            <a className="lp-btn lp-btn--deep" href={REPO_URL}>
              {t.nav.github}
            </a>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <Logo size={24} />
        <div>
          <span>{t.footer.licence}</span>
          <span>{t.footer.mock}</span>
        </div>
        {selectMarket && (
          <a href="https://country.is/" rel="noreferrer">
            IP · country.is
          </a>
        )}
        <a href={libraryUrl}>{t.footer.storybook}</a>
        <a href="https://tanziro.com">{t.footer.credit}</a>
      </footer>
    </div>
  );
}
