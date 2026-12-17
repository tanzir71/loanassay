import data from './seed.json';
import { codes, seq, sum, type Document, type Product, type Loan } from '../app/model';
import type { Action, Code, Detail, Flag, Party, Rules } from '../app/caseData';

export const now = () => Math.floor(Date.now() / 1000);
const day = 86400;
export const products: Record<string, Product> = Object.fromEntries(
  data.products.map((name) => [name, { ...data.policy, name }]),
);
export const types = data.types;
const rules = data.rules as unknown as Rules;
export const maker = 'DEMO-M',
  checker = 'DEMO-C';

function scoreParty(p: Party): Detail['partyScores'][number] {
  const fs = p.facilities;
  const limit = sum(fs.map((f) => f.limit)),
    balance = sum(fs.map((f) => f.outstanding)),
    overdue = sum(fs.map((f) => f.overdue));
  const rank = Math.max(codes.indexOf(p.code), ...fs.map((f) => codes.indexOf(f.code)));
  const ratio = (prefix: string) => {
    const group = fs.filter((f) => f.kind.startsWith(prefix));
    return (100 * sum(group.map((f) => f.overdue))) / Math.max(1, sum(group.map((f) => f.limit)));
  };
  const values = [
    rank,
    p.npi,
    (100 * fs.filter((f) => f.overdue > 0).length) / Math.max(fs.length, 1),
    ratio('Long'),
    ratio('Short'),
    p.rescheduled,
    p.recentNpi,
  ];
  const points = rules.parameters.map(([, full, partial, max, less], i) =>
    values[i] <= full ? max : values[i] <= partial ? less : 0,
  );
  const scores = [
    100 - (100 * overdue) / Math.max(1, balance) - 15 * rank,
    (100 * sum(points)) / sum(rules.parameters.map((r) => r[3])),
    100 - p.requests * 12,
    100 - p.pg * 25,
    100 - p.terminated * 20,
    100 - (50 * balance) / Math.max(limit, 1),
  ];
  const score = Math.round(sum(Object.values(rules.weights).map((w, i) => Math.max(0, scores[i]) * w)) / 100);
  return { score, limit, balance, overdue, worst: codes[rank], values, points };
}

export function required(policy: Product, amount: number, secured: boolean, legal: string) {
  const applies: Record<string, boolean> = {
    Always: true,
    'Above 5 lakh': amount > 500000,
    'Above 40 lakh': amount > 4000000,
    'Secured only': secured,
    'Limited company': legal === 'Limited company',
    Partnership: legal === 'Partnership',
  };
  return policy.checklist.filter((row) => row.enabled && applies[row.condition]).map((row) => row.kind);
}

export function assess(c: Detail) {
  const documents = c.documents.filter((d) => !d.superseded);
  c.required = c.needed.length;
  c.missing = c.needed.filter((k) => !documents.some((d) => d.kind === k));
  c.received = c.required - c.missing.length;
  c.files = documents.length;
  const flags: Flag[] = [];
  const flag = (source: string, code: string, level: string, message: string) => {
    const id = source + ':' + code;
    flags.push({
      id,
      source,
      code,
      level,
      message,
      review: c.flags.find((f) => f.id === id && f.message === message)?.review || null,
    });
  };
  for (const d of documents) {
    for (const [code, level, message] of d.signals) flag(d.id, code, level, message);
    if (d.kind === 'CIB report' && !c.parties.length)
      flag(d.id, 'cib.unparsed', 'High', 'Add the CIB report details for manual review');
    const days = c.policy.checklist.find((check) => check.kind === d.kind)?.days;
    if (days && d.date && now() - d.date > days * day)
      flag(d.id, 'age', 'High', d.kind + ' is older than ' + days + ' days');
    if (d.verified === 'Mismatch')
      flag(d.id, 'issuer.mismatch', 'Critical', 'Issuer disagrees with the submitted document');
  }
  c.partyScores = c.parties.map(scoreParty);
  c.worst = c.parties.length ? codes[Math.max(...c.partyScores.map((s) => codes.indexOf(s.worst)))] : null;
  c.parties.forEach((p, i) => {
    const { worst } = c.partyScores[i];
    if ([...rules.reject, ...rules.refer].includes(worst))
      flag(
        String(i),
        'cib.class',
        rules.reject.includes(worst) ? 'Critical' : 'High',
        p.type + ' · ' + worst,
      );
    if (now() - p.date > rules.maxAge * day) flag(String(i), 'cib.stale', 'High', 'Refresh CIB · ' + p.type);
    if (p.forced || p.stay) flag(String(i), 'cib.exception', 'High', 'Stay order or forced loan · ' + p.type);
  });
  const f = c.financial,
    credits = sum(c.flows.map((r) => r.credit));
  if (credits && f.turnover > 2 * credits)
    flag('flows', 'turnover.mismatch', 'High', 'Turnover exceeds statement credits by more than 2×');
  if (f.tax && f.turnover > 2 * f.tax)
    flag('flows', 'tax.mismatch', 'High', 'Turnover exceeds reported tax income by more than 2×');
  c.flags = flags;
  const current = flags.filter((f) => f.review?.state !== 'Dismissed');
  c.signal = current[0]?.message || '';
  c.levels = current.map((f) => f.level);
  c.dscr = f.debt ? Number((f.net / f.debt).toFixed(2)) : null;
  c.cover = Number((f.collateral / c.amount).toFixed(2));
  const rated = documents.flatMap((d) => (d.score == null ? [] : [d.score]));
  c.auth = rated.length ? Math.min(...rated) : null;
  c.cib = c.partyScores.length ? Math.min(...c.partyScores.map((s) => s.score)) : null;
  c.cash = c.dscr === null ? null : Math.min(100, Math.max(0, Math.round(c.dscr * 54)));
  if (c.sampleScores) [c.auth, c.cib, c.cash] = c.sampleScores;
  c.blocked =
    flags.some((f) => f.code === 'cib.stale') || c.partyScores.some((s) => rules.reject.includes(s.worst));
  c.referral =
    (c.auth != null && c.auth < rules.threshold) ||
    c.parties.some((p) => p.stay) ||
    c.partyScores.some((s) => rules.refer.includes(s.worst));
  c.factors = [
    c.auth,
    c.cib,
    c.cash,
    c.cover ? Math.min(100, Math.round(c.cover * 50)) : null,
    f.sector,
    f.management,
  ];
  const raw = Math.round(100 - sum(c.factors.map((n, i) => (n || 0) * c.weights[i])) / 100);
  c.risk =
    c.auth === null || c.cib === null || c.cash === null
      ? null
      : Math.max(c.auth < rules.threshold ? 71 : 0, raw);
  c.grade =
    c.risk === null
      ? null
      : (['A', 'B', 'C', 'D', 'E'] as const)[[15, 30, 55, 80].filter((v) => c.risk! >= v).length];
  c.minutes = c.history.length ? (c.history[0].at - c.created) / 60 : null;
  return c;
}

export type Application = {
  name: string;
  product: string;
  branch: string;
  amount: number;
  turnover?: number;
  external?: string;
  legal?: string;
  tin?: string;
  nid?: string;
  cif?: string;
  rm?: string;
  remarks?: string;
  secured?: boolean;
  files?: Record<string, string>;
};

export function blankCase(a: Application, ref: string, origin = 'Manual'): Detail {
  const policy = products[a.product],
    secured = !!a.secured,
    legal = a.legal || 'Proprietorship';
  const created = now();
  return {
    name: a.name,
    product: a.product,
    amount: +a.amount,
    branch: a.branch,
    ref,
    origin,
    secured,
    legal,
    policy,
    maker,
    external: a.external || '',
    tin: a.tin || '',
    nid: a.nid || '',
    cif: a.cif || '',
    rm: a.rm || '',
    remarks: a.remarks || '',
    stage: 'Under review',
    created,
    updated: created,
    revision: 1,
    history: [],
    documents: [],
    requests: [],
    rules,
    needed: required(policy, +a.amount, secured, legal),
    missing: [],
    recommendation: null,
    parties: [],
    flows: [],
    financial: {
      debt: 0,
      net: 0,
      turnover: Number(a.turnover || 0),
      tax: 0,
      collateral: 0,
      sector: 0,
      management: 0,
      icrrs: 0,
    },
    flags: [],
    weights: [30, 20, 20, 15, 10, 5],
    factors: [],
    partyScores: [],
    risk: null,
    auth: null,
    cib: null,
    cash: null,
    grade: null,
    worst: null,
    dscr: null,
    cover: 0,
    files: 0,
    required: 0,
    received: 0,
    signal: '',
    minutes: null,
    referral: false,
    blocked: false,
  };
}

export function documentFor(kind: string, id: string, name: string, at = now()): Document {
  return {
    kind,
    id,
    file: kind + ' · ' + name + '.pdf',
    reader: 'Sample',
    source: 'Fictional applicant',
    pages: kind === 'Bank statement' ? 14 : 1,
    fields: { name },
    verified: 'Pending',
    signals: [],
    score: 95,
    version: 1,
    date: at,
    sha: 'sample-' + id,
    scan: 'Simulated',
    folder: '',
    text: 'Sample document · ' + kind + '\nBusiness name: ' + name,
  };
}

function sampleBorrower(name: string, lakh: number, code: Code, anchor: number) {
  const p = structuredClone(data.principal[0]) as Party;
  p.name = name;
  p.date += anchor;
  p.code = code;
  p.forced = false;
  p.emi = Number((lakh * 0.04).toFixed(2));
  p.days = code === 'UC' ? 0 : 32;
  p.facilities = p.facilities
    .slice(0, 2)
    .map((f, j) => ({
      ...f,
      limit: lakh,
      outstanding: Number((lakh * (0.48 + j * 0.1)).toFixed(1)),
      overdue: j && code !== 'UC' ? 1 : 0,
      code: j ? code : 'UC',
      history: [...Array(22).fill('UC'), code, code],
    }));
  p.vintages = [lakh * 1.2, lakh * 1.1, lakh];
  return p;
}

export function sampleInputs(c: Detail, i: number, code: Code, anchor: number) {
  if (c.documents.some((d) => d.kind === 'CIB report')) {
    c.parties = i
      ? [sampleBorrower(c.name, c.amount / 100000, code, anchor)]
      : (structuredClone(data.principal) as Party[]).map((p) => ({ ...p, date: p.date + anchor }));
  }
  if (c.documents.some((d) => d.kind === 'Bank statement')) {
    c.flows = seq(12).map((m) => ({
      month: '2026-' + String(m + 1).padStart(2, '0'),
      credit: 1850000 + 90000 * ((m * 7 + i) % 10),
      debit: 1590000 + 88000 * ((m * 4 + i) % 11),
      balance: 600000 + 21000 * m,
    }));
    c.financial = {
      turnover: c.financial.turnover || (i ? 18e6 : 58e6),
      tax: 12e6,
      net: i ? 1610000 : 1180000,
      debt: 1e6,
      collateral: c.amount * 1.44,
      sector: i ? 76 : 55,
      management: 86,
      icrrs: i ? (c.sampleScores && c.sampleScores[0] < 65 ? 4 : 2) : 4,
    };
  }
}

export function portfolio() {
  const anchor = now();
  return data.cases.map((row, i) => {
    const [name, lakh, auth, code, cib, stage, signal] = row as [
      string,
      number,
      number,
      Code,
      number,
      string,
      string,
    ];
    const product = data.products[[0, 1, 3, 0, 2, 1, 0][i % 7]];
    const c = blankCase(
      {
        name,
        amount: lakh * 100000,
        product,
        branch: ['0112', '0207', '0410', '0301'][i % 4],
        cif: 'D-' + (516789 + i),
        secured: i % 2 === 0,
      },
      'LN-26-' + String(381 - i * 3).padStart(4, '0'),
      'Sample',
    );
    c.created = anchor - (i % 2 ? i * 2 : i) * day - (i + 1) * 3600;
    c.stage = stage;
    c.sampleScores = [auth, cib, i ? Math.min(99, cib + 6) : 63];
    const kinds = i
      ? ['Bank statement', ...c.needed.filter((k) => k !== 'Bank statement')]
      : [
          'Bank statement',
          'Bank statement',
          'Trade licence',
          'e-TIN',
          'NID',
          'Audited financials',
          'Land papers',
          'Other',
          'CIB report',
        ];
    if (!i) c.needed = [...c.needed, 'RJSC documents'];
    c.documents = kinds.slice(0, stage === 'Awaiting docs' ? 4 : undefined).map((k, j) => {
      const d = documentFor(k, c.ref + '-' + j, name, c.created);
      d.score = j ? Math.max(auth, [0, 97, 66, 91, 94, 71, 88, 82, 76][j] || 92) : auth;
      d.verified = d.score >= 90 ? 'Verified' : 'Pending';
      if (!i) {
        d.file = [
          'DBBL · Jul–Dec',
          'Core banking · Jul–Dec',
          'Trade licence 2026',
          'TIN certificate',
          'NID · proprietor',
          'Audited accounts FY25',
          'Khatian',
          'Stock report · Nov',
          'CIB report · December',
        ][j];
        if (j < 2) {
          d.fields = {
            name,
            '15 Nov · closing balance': '৳ 6,12,450',
            '18 Nov · opening balance': j ? '৳ 6,12,450' : '৳ 10,32,450',
          };
          d.source = j ? 'Bank pull' : 'Applicant';
          d.text = Object.entries(d.fields)
            .map(([k, v]) => k + ' · ' + v)
            .join('\n');
        }
        if (!j) d.signals.push(['structure.font_split', 'High', 'Font subset changes on page 3']);
        if (j === 2) d.signals.push(['issuer.unconfirmed', 'Medium', 'Trade licence not found in register']);
      }
      if (!j && signal)
        d.signals.unshift([
          i ? 'sample.signal' : 'content.balance_break',
          auth < 40 ? 'Critical' : auth < 65 ? 'High' : 'Medium',
          signal,
        ]);
      return d;
    });
    sampleInputs(c, i, code, anchor);
    // An incomplete file may already have a CIB report from the bank.
    if (!c.parties.length) c.parties = [sampleBorrower(name, lakh, code, anchor)];
    const action = (
      operation: string,
      state: string,
      by: string,
      minutes: number,
      reason: string,
    ): Action => ({ operation, state, by, reason, at: c.created + minutes * 60 });
    c.history.push(action('attach', '', maker, 5 + i, 'Sample file set received'));
    if (['With checker', 'Approved', 'Rejected'].includes(stage)) {
      c.recommendation = action(
        'recommend',
        stage === 'Rejected' ? 'Reject' : 'Approve',
        maker,
        28,
        'Sample review completed',
      );
      c.history.push(c.recommendation);
    }
    if (stage === 'Approved' || stage === 'Rejected')
      c.history.push(
        action('decision', stage === 'Approved' ? 'Approve' : 'Reject', checker, 45, 'Fictional decision'),
      );
    c.updated = c.history.at(-1)!.at;
    return assess(c);
  });
}

export function asLoan(c: Detail): Loan {
  const { requests, ...rest } = c;
  return { ...rest, requests: requests.length };
}
