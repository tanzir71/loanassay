import { copy, SETUP_PROMPT } from './content';
import { languages } from './languages';

export const markets: Record<string, [string, string, string, string, string, string, string]> = {
  BD: ['Bangladesh', 'bn', 'BDT', 'Trade licence', 'e-TIN', 'NID', 'CIB'],
  IN: ['India', 'hi', 'INR', 'Udyam', 'PAN / GSTIN', 'Voter ID', 'CIBIL'],
  PK: ['Pakistan', 'ur', 'PKR', 'SECP', 'NTN', 'CNIC', 'eCIB'],
  NP: ['Nepal', 'ne', 'NPR', 'OCR', 'PAN / VAT', 'नागरिकता', 'KSKL'],
  LK: ['Sri Lanka', 'si', 'LKR', 'BR', 'TIN', 'NIC', 'CRIB'],
  ID: ['Indonesia', 'id', 'IDR', 'NIB', 'NPWP', 'KTP', 'SLIK'],
  MY: ['Malaysia', 'ms', 'MYR', 'SSM', 'TIN', 'MyKad', 'CCRIS'],
  PH: ['Philippines', 'fil', 'PHP', 'DTI / SEC', 'BIR TIN', 'PhilID', 'CIC'],
  VN: ['Vietnam', 'vi', 'VND', 'Đăng ký doanh nghiệp', 'Mã số thuế', 'Căn cước', 'CIC'],
  TH: ['Thailand', 'th', 'THB', 'DBD', 'เลขผู้เสียภาษี', 'บัตรประชาชน', 'NCB'],
  EG: ['Egypt', 'ar', 'EGP', 'السجل التجاري', 'البطاقة الضريبية', 'الرقم القومي', 'I-Score'],
  KE: ['Kenya', 'sw', 'KES', 'BRS', 'KRA PIN', 'National ID', 'CRB'],
  TZ: ['Tanzania', 'sw', 'TZS', 'BRELA', 'TRA TIN', 'NIDA', 'CRB'],
  UG: ['Uganda', 'en', 'UGX', 'URSB', 'URA TIN', 'NIN', 'CRB'],
  NG: ['Nigeria', 'en', 'NGN', 'CAC', 'Tax ID', 'NIN', 'Credit bureau'],
  GH: ['Ghana', 'en', 'GHS', 'ORC', 'TIN', 'Ghana Card', 'Credit bureau'],
  ZA: ['South Africa', 'en', 'ZAR', 'CIPC', 'SARS', 'SA ID', 'Credit bureau'],
  BR: ['Brazil', 'pt', 'BRL', 'Junta Comercial', 'CNPJ', 'CPF', 'SCR'],
  MX: ['Mexico', 'es', 'MXN', 'Acta constitutiva', 'RFC', 'INE', 'Buró de Crédito'],
  CO: ['Colombia', 'es', 'COP', 'Registro mercantil', 'RUT / NIT', 'Cédula', 'Central de riesgo'],
  PE: ['Peru', 'es', 'PEN', 'SUNARP', 'RUC', 'DNI', 'SBS'],
};
export type Region = { code: string; language: string };
export const fallback = { code: 'BD', language: 'en' };
const key = 'loanassay-region-v1';
export function choose(code: string, lang?: string | null): Region {
  if (!Object.hasOwn(markets, code)) return fallback;
  const local = markets[code][1];
  return { code, language: lang === local || lang === 'en' ? lang : local };
}
function browserLanguage(code: string) {
  const local = markets[code]?.[1];
  const lang = navigator.languages.find((l) => [local, 'en'].includes(l.split('-')[0]))?.split('-')[0];
  return choose(code, lang || local);
}
export function selectedRegion() {
  const query = new URLSearchParams(location.search),
    code = query.get('market')?.toUpperCase(),
    lang = query.get('lang');
  if (code) return choose(code, lang);
  if (lang === 'en') return fallback;
  if (lang) return choose(Object.keys(markets).find((k) => markets[k][1] === lang) || 'BD', lang);
  try {
    const pref = JSON.parse(localStorage.getItem(key) || 'null');
    if (pref && typeof pref.code === 'string') return choose(pref.code, pref.language);
  } catch {
    /* storage may be unavailable */
  }
}
export async function detectRegion() {
  try {
    const r = await fetch('https://api.country.is/', {
      signal: AbortSignal.timeout(2000),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (r.ok) {
      const { country } = await r.json();
      if (typeof country === 'string' && Object.hasOwn(markets, country)) return browserLanguage(country);
      return fallback;
    }
  } catch {
    /* Content remains available without location access. */
  }
  for (const lang of navigator.languages) {
    const country = new Intl.Locale(lang).region;
    if (country && Object.hasOwn(markets, country)) return browserLanguage(country);
  }
  return fallback;
}
export function remember(region?: Region) {
  try {
    if (region) localStorage.setItem(key, JSON.stringify(region));
    else localStorage.removeItem(key);
  } catch {
    /* URL remains shareable */
  }
  const url = new URL(location.href);
  url.searchParams.delete('market');
  url.searchParams.delete('lang');
  if (region) {
    if (region.code !== 'BD') url.searchParams.set('market', region.code);
    url.searchParams.set('lang', region.language);
  }
  history.replaceState(history.state, '', url);
}
export function regional(region: Region) {
  const { code, language } = region;
  const [name, local, currency, business, tax, id, bureau] = markets[code];
  const localName = local === 'bn' ? 'বাংলা' : languages[local].name;
  const intl = language === 'fil' ? 'fil-PH' : language + '-' + code;
  const amount = (n: number) =>
    new Intl.NumberFormat(intl, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  if (code === 'BD')
    return { t: copy[language === 'bn' ? 'bn' : 'en'], promptText: SETUP_PROMPT, localName, amount };
  const pack = languages[language];
  const city = new Intl.DisplayNames([intl], { type: 'region' }).of(code) || name;
  const t = structuredClone(copy.en);
  const [how, evidence, screens, setup, roadmap] = pack.nav;
  t.nav = {
    ...t.nav,
    how,
    evidence,
    screens,
    setup,
    roadmap,
    github: 'GitHub',
    lang: language === 'en' ? localName : 'English',
  };
  t.title = pack.title;
  t.eyebrow = city + ' · ' + pack.onsite + ' · Apache 2.0';
  t.lead = pack.lead.replace('$', city);
  t.ctaPrimary = setup;
  t.ctaSecondary = screens;
  t.chips = [pack.onsite, bureau, currency];
  t.docsLabel = pack.docTitle + ' · ' + city;
  t.docs = pack.docs.map((label, i) => ({
    en: label,
    bn: [business, tax, id, currency, 'PDF', bureau, 'PDF / JPG'][i],
  }));
  const [problem, method, models, examples, install, phases, pilot] = pack.headings;
  t.problem = {
    num: '01 · ' + city,
    title: problem,
    lead: pack.review,
    cards: pack.problems.map((title, i) => ({
      title,
      body: [pack.docs[3] + ' · ' + currency, business + ' · ' + id, tax + ' · ' + bureau][i],
      tag: ['PDF', 'ID', 'LOS'][i],
    })),
  };
  t.how = {
    num: '02 · ' + how,
    title: method,
    steps: pack.steps.map((title, i) => ({
      title,
      body: [
        'PDF · JPG · ZIP',
        business + ' · ' + id,
        'OCR · PDF',
        currency + ' · ' + tax,
        'QR · ' + bureau,
        'A – E',
        'Maker / Checker',
        'LOS · CRM',
      ][i],
    })),
  };
  t.models = {
    num: '03 · ' + evidence,
    title: models,
    stats: [
      { value: amount(612450), body: pack.docs[3] + ' · 15/11' },
      { value: amount(420000), body: pack.problems[0] + ' · 18/11' },
      { value: '34 / 100', body: pack.problems[2] },
    ],
    summaryTitle: evidence,
    summaryMeta: '15/11 – 18/11',
    lines: [
      { text: pack.docs[3] + ' · ' + amount(1032450), ev: 'E-03' },
      { text: pack.docs[1] + ' · ' + tax + ' · ' + amount(1200000), ev: 'E-08' },
      { text: pack.docs[4] + ' · ' + amount(5800000), ev: 'E-12' },
    ],
    summaryFoot: pack.review,
  };
  t.screens = {
    num: '04 · ' + screens,
    title: examples,
    lead: pack.sample,
    items: t.screens.items.map((s, i) => ({
      ...s,
      title: pack.views[i],
      body: ['A – E', pack.nav[1], 'Maker / Checker', 'CSV · XLSX · PDF'][i],
    })),
  };
  t.setup = {
    num: '05 · ' + setup,
    title: install,
    lead: pack.onsite + ' · Docker · Linux',
    steps: pack.install.map((title, i) => ({
      title,
      body: ['Docker Compose', 'MFA · SAML', 'REST / SFTP / CSV', tax + ' · ' + bureau, 'Shadow mode'][i],
    })),
    copy: pack.copy,
    copied: '✓ ' + pack.copy,
  };
  t.roadmap = {
    num: '06 · ' + roadmap,
    title: phases,
    phases: pack.phases.map((title, i) => ({
      title,
      phase: '0' + (i + 1),
      body: [business + ' · ' + tax, 'OCR · PDF', pack.review, 'LOS · CRM'][i],
    })),
  };
  t.cta = { title: pilot, body: pack.review };
  t.footer = {
    licence: 'Apache-2.0 · ' + city,
    mock: pack.sample,
    credit: 'Tanzir Rahman · tanziro.com',
    storybook: 'Storybook',
  };
  const promptText = `Help our IT team evaluate LoanAssay in ${name} using synthetic ${currency} SME cases.
Keep all data and models on premises. Wait for an answer after each step.
1. Check Docker Compose, storage, network access and backups.
2. Clone https://github.com/tanzir71/loanassay and follow the README for an isolated shadow workspace.
3. Enroll two administrators and separate makers from checkers. Never ask me to paste secrets.
4. Map our LOS fields and review sample identifiers (${business}, ${tax}, ${id}) and ${bureau} reports with our local team. These are examples, not configured integrations.
5. Check currency, local thresholds and retention with the bank. The sample scorecard uses Bangladesh data. List implementation gaps before any pilot.
6. Keep connectors and model services off. Run docker compose exec workspace python -m server.doctor. Use Manual sync and its template to create three synthetic cases. Check duplicate IDs, export the queue CSV and review JSON, reconcile manually and inspect the audit trail. Document the same steps for connector outages.`;
  return { t, promptText, localName, amount };
}
