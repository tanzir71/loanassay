import { useEffect, useRef, useState } from 'react';
import { Logo, Button } from '../components';
import { copy, SETUP_PROMPT, REPO_URL, type Locale } from './content';
import './landing.css';

const STEP_COLORS = ['#01295f', '#01295f', '#0b7a87', '#0b7a87', '#0b7a87', '#c98a14', '#1a7f52', '#1a7f52'];
const PHASE_COLORS = ['#01295f', '#0b7a87', '#c98a14', '#1a7f52'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Small visuals for the three problem cards. Mock data, shown in English in both locales. */
function ProblemViz({ kind }: { kind: number }) {
  if (kind === 0) {
    const rows: [string, string, boolean][] = [['15 Nov', '6,12,450', false], ['18 Nov', '10,32,450', true], ['21 Nov', '8,22,450', false], ['26 Nov', '7,58,450', false]];
    return <div className="lp-viz" aria-hidden="true">{rows.map(([d, v, hi]) => <div key={d} className={hi ? 'lp-viz__row is-hi' : 'lp-viz__row'}><span>{d}</span><b>{v}</b></div>)}</div>;
  }
  if (kind === 1) {
    const rows: [string, string][] = [['RJSC certificate signature', '#1a7f52'], ['Land record QR payload', '#1a7f52'], ['Audited accounts DVS code', '#c98a14'], ['Trade licence register', '#b42318']];
    return <div className="lp-viz" aria-hidden="true">{rows.map(([l, c]) => <div key={l} className="lp-viz__row"><span>{l}</span><i style={{ background: c }} /></div>)}</div>;
  }
  const bars: [string, string, number, string][] = [['NBR return', '৳ 1.2 cr', 21, '#c4cbd3'], ['Statements', '৳ 3.1 cr', 54, '#0b7a87'], ['Audited', '৳ 5.8 cr', 100, '#b42318']];
  return <div className="lp-viz" aria-hidden="true">{bars.map(([l, v, w, c]) => <div key={l} className="lp-viz__bar"><div><span>{l}</span><b>{v}</b></div><em style={{ width: `${w}%`, background: c }} /></div>)}</div>;
}

type LandingProps = {
  initialLocale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
  libraryUrl?: string;
};

export function Landing({ initialLocale = 'en', onLocaleChange, libraryUrl = `${import.meta.env.BASE_URL}storybook/` }: LandingProps) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [copied, setCopied] = useState(false);
  const prompt = useRef<HTMLPreElement>(null);
  const t = copy[locale];
  const nextLocale = locale === 'en' ? 'bn' : 'en';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(SETUP_PROMPT);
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
    <div className="lp" lang={locale}>
      <header className="lp-nav">
        <Logo size={28} />
        <nav>
          <a href="#how">{t.nav.how}</a>
          <a href="#evidence">{t.nav.evidence}</a>
          <a href="#screens">{t.nav.screens}</a>
          <a href="#setup">{t.nav.setup}</a>
          <a href="#roadmap">{t.nav.roadmap}</a>
          <button className="lp-lang" lang={nextLocale} onClick={() => {
            setLocale(nextLocale);
            onLocaleChange?.(nextLocale);
          }}>{t.nav.lang}</button>
          <a className="lp-btn lp-btn--navy" href={REPO_URL}>{t.nav.github}</a>
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero__text">
            <p className="lp-eyebrow">{t.eyebrow}</p>
            <h1>{t.title}</h1>
            <p className="lp-lead">{t.lead}</p>
            <div className="lp-cta">
              <a className="lp-btn lp-btn--navy" href="#setup">{t.ctaPrimary}</a>
              <a className="lp-btn lp-btn--soft" href="#screens">{t.ctaSecondary}</a>
            </div>
            <ul className="lp-chips">{t.chips.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="lp-hero__art" aria-hidden="true">
            <img src={`${import.meta.env.BASE_URL}screens/D2-case-overview-risk.png`} width="1296" height="810" fetchPriority="high" alt="" />
            <div className="lp-verdict">
              <div><strong>34</strong><span>Authenticity · high risk</span></div>
              <p>15 Nov closes at ৳ 6,12,450. 18 Nov adds ৳ 4,20,000 the issuer never recorded.</p>
              <code>content.balance_break</code>
            </div>
          </div>
        </section>

        <section className="lp-docs">
          <p>{t.docsLabel}</p>
          <ul>{t.docs.map((d) => <li key={d.en}><b>{d.en}</b><span lang="bn">{d.bn}</span></li>)}</ul>
        </section>

        <section className="lp-sec lp-sec--white">
          <p className="lp-num">{t.problem.num}</p>
          <h2>{t.problem.title}</h2>
          <p className="lp-sec__lead">{t.problem.lead}</p>
          <div className="lp-grid lp-grid--3">
            {t.problem.cards.map((c, i) => (
              <article key={c.title} className="lp-card">
                <ProblemViz kind={i} />
                <h3>{c.title}</h3><p>{c.body}</p><small>{c.tag}</small>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="lp-sec">
          <p className="lp-num">{t.how.num}</p>
          <h2>{t.how.title}</h2>
          <ol className="lp-steps">
            {t.how.steps.map((s, i) => <li key={s.title}><em style={{ background: STEP_COLORS[i] }} /><span>{pad(i + 1)}</span><h3>{s.title}</h3><p>{s.body}</p></li>)}
          </ol>
        </section>

        <section id="evidence" className="lp-sec lp-sec--white">
          <p className="lp-num">{t.models.num}</p>
          <h2>{t.models.title}</h2>
          <div className="lp-models">
            <div className="lp-models__stats">{t.models.stats.map((s) => <div key={s.value}><strong>{s.value}</strong><p>{s.body}</p></div>)}</div>
            <div className="lp-summary">
              <header><b>{t.models.summaryTitle}</b><span>{t.models.summaryMeta}</span></header>
              {t.models.lines.map((l) => <div key={l.ev} className="lp-summary__line"><p>{l.text}</p><code>{l.ev}</code></div>)}
              <footer>{t.models.summaryFoot}</footer>
            </div>
          </div>
        </section>

        <section id="screens" className="lp-sec">
          <p className="lp-num">{t.screens.num}</p>
          <h2>{t.screens.title}</h2>
          <p className="lp-sec__lead">{t.screens.lead}</p>
          <div className="lp-grid lp-grid--2">
            {t.screens.items.map((s) => <figure key={s.title} className="lp-shot"><div><img src={s.src} alt={s.title} loading="lazy" /></div><figcaption><h3>{s.title}</h3><p>{s.body}</p></figcaption></figure>)}
          </div>
        </section>

        <section id="setup" className="lp-sec lp-sec--ink">
          <p className="lp-num">{t.setup.num}</p>
          <h2>{t.setup.title}</h2>
          <p className="lp-sec__lead">{t.setup.lead}</p>
          <div className="lp-setup">
            <ol>{t.setup.steps.map((s, i) => <li key={s.title}><span>{pad(i + 1)}</span><div><b>{s.title}</b><p>{s.body}</p></div></li>)}</ol>
            <div className="lp-prompt">
              <header><i /><i /><i /><span>setup-prompt.txt</span>
                <Button variant="primary" aria-live="polite" onClick={copyPrompt}>{copied ? t.setup.copied : t.setup.copy}</Button>
              </header>
              <pre lang="en" ref={prompt}>{SETUP_PROMPT}</pre>
            </div>
          </div>
        </section>

        <section id="roadmap" className="lp-sec lp-sec--white">
          <p className="lp-num">{t.roadmap.num}</p>
          <h2>{t.roadmap.title}</h2>
          <div className="lp-grid lp-grid--4">
            {t.roadmap.phases.map((p, i) => <article key={p.phase} className="lp-card lp-card--phase"><em style={{ background: PHASE_COLORS[i] }} /><small>{p.phase}</small><h3>{p.title}</h3><p>{p.body}</p></article>)}
          </div>
        </section>

        <section className="lp-final">
          <div><h2>{t.cta.title}</h2><p>{t.cta.body}</p></div>
          <div className="lp-cta">
            <a className="lp-btn lp-btn--white" href="#setup">{t.ctaPrimary}</a>
            <a className="lp-btn lp-btn--deep" href={REPO_URL}>{t.nav.github}</a>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <Logo size={24} />
        <div><span>{t.footer.licence}</span><span>{t.footer.mock}</span></div>
        <a href={libraryUrl}>{t.footer.storybook}</a>
        <a href="https://tanziro.com">{t.footer.credit}</a>
      </footer>
    </div>
  );
}
