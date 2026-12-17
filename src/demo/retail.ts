import { maker, checker, now } from './portfolio';
import {
  pay,
  type Application,
  type RetailCase,
  type Rules,
  type Month,
  type Offer,
} from '../app/retailModel';
const rules: Rules = Object.fromEntries(
  ['Wedding', 'Personal', 'Travel', 'Education'].map((name, i) => [
    name,
    {
      minimum: 50000,
      maximum: [300000, 500000, 300000, 500000][i],
      rate: [9.5, 12.5, 9, 11][i],
      terms: [
        [6, 12, 18],
        [12, 18, 24, 36],
        [6, 9, 12],
        [12, 18, 24, 36],
      ][i],
      multiple: 2.5,
      debt: 50,
      score: 70,
    },
  ]),
);
const bank = 'Demo Bank';
const ledger = {
  spending: {
    'Rent and home': 16000,
    'Food and groceries': 9800,
    Transport: 4200,
    'Bills and phone': 3600,
    'Loan EMIs': 8500,
    'Mobile wallet cash-out': 2900,
    Shopping: 2400,
    Other: 1300,
  },
  months: Array.from({ length: 12 }, (_, i): Month => ({
    label: '2025-' + String(i + 1).padStart(2, '0'),
    days: i === 7 ? 14 : 26 + (i % 4),
    income: 62400 + (i % 4) * 1800,
    out: 43450 + (i % 5) * 3000,
    salary: 62400,
    emi: 8500,
    bills: true,
    late: i === 7,
  })),
  hash: 'Sample · 7f3a…c21e',
  rows: 1486,
  coverage: 12,
  emi: 8500,
  salary: 62400,
};
const checks = [
  'Matches the Bengal Ledger CSV format',
  'Covers the requested months',
  'Salary matches the bank statement',
  'No obvious editing signals',
  'Not used before',
  'Phone matches the NID check',
  'Thin coverage in August',
].map((title, i) => ({
  title,
  ok: i < 6,
  detail: [
    '1,486 rows',
    'January to December',
    '6 overlapping months within 1%',
    'No repeated rows',
    'First use of this sample',
    'Sample officer check',
    '14 days of transactions',
  ][i],
}));
const example = (i: number): RetailCase => {
  const product = [
    'Wedding',
    'Travel',
    'Personal',
    'Wedding',
    'Personal',
    'Education',
    'Education',
    'Personal',
  ][i];
  const rule = rules[product];
  const amount = [150000, 90000, 80000, 250000, 50000, 120000, 100000, 120000][i];
  const months = [12, 9, 18, 12, 12, 24, 12, 12][i];
  const score = [78, 85, 64, 45, 55, 68, 71, 58][i];
  const monthly = pay(amount, rule.rate, months);
  const at = now() - 720 - i * 1600;
  const v = {
    salary: 62400,
    emi: 8500,
    score,
    matched: true,
    documents: true,
    cib: 'Clear',
    reason: 'Sample statement reviewed',
    by: maker,
  };
  const has = i !== 5;
  const complete = i === 1 || i === 6;
  const sampleLedger = structuredClone(ledger);
  const sampleChecks = structuredClone(checks);
  if (complete) {
    sampleLedger.months[7].days = 28;
    sampleChecks[6] = { ok: true, title: 'SMS coverage', detail: 'Over 20 days each month' };
  }
  if (i === 3)
    sampleChecks[3] = { ok: false, title: 'Review duplicate rows', detail: '3 repeated transactions' };
  if (i === 7)
    sampleChecks[2] = { ok: false, title: 'Statement mismatch', detail: 'Request supporting evidence' };
  return {
    name: [
      'Nusrat Jahan',
      'Tania Sultana',
      'Arif Hossain',
      'Sadia Islam',
      'Rakib Ahmed',
      'Mehedi Hasan',
      'Joya Das',
      'Imran Kabir',
    ][i],
    ref: 'LN-R-26-' + (1182 - 3 * i),
    product,
    amount,
    months,
    stage: i === 3 ? 'On hold' : i === 6 ? 'Offered' : 'Under review',
    offered: i === 6 ? at + 7800 : undefined,
    rate: rule.rate,
    at,
    submitted: at + 30,
    score,
    eligible: score >= 70,
    monthly,
    owner: maker,
    branch: '0112',
    revision: 1,
    debt: Math.round((100 * (monthly + 8500)) / 62400),
    count: 4,
    verification: v,
    checks: has ? sampleChecks : [],
    file: has ? (complete ? 'checked' : 'review') : 'none',
    ledger: has ? sampleLedger : undefined,
    rules,
    documents: ['NID front', 'NID back', 'Selfie', 'Salary or bank statement'].map((kind, j) => ({
      kind,
      id: String(j),
      file: 'sample.pdf',
      pages: 1,
    })),
    events: [{ actor: maker, event: 'Sample review', at }],
  };
};
const initial = () => Array.from({ length: 8 }, (_, i) => example(i));
let cases = initial();
let active: Application | undefined;
export function resetRetail() {
  cases = initial();
  active = undefined;
}
function application(c: RetailCase): Application {
  return {
    bank,
    ref: c.ref,
    rules,
    amount: c.amount,
    months: c.months,
    stage: 'Invited',
    product: c.product,
    ledgerUrl: '',
  };
}
function offer(c: Application, withFile: boolean): Offer {
  const rate = rules[c.product].rate;
  return {
    expires: now() + 7 * 86400,
    monthly: pay(c.amount, rate, c.months),
    rate,
    emi: 8500,
    salary: withFile ? ledger.months.map(() => true) : [],
    bills: withFile ? ledger.months.map((m) => !m.late) : [],
    agreement:
      'Fictional demonstration only. You agree to the sample amount, rate, term and monthly payment shown above. No funds will move.',
  };
}
export function retailDemo(path: string, body: unknown, actor: string) {
  const [, action, id, operation] = path.split('?')[0].split('/');
  const input = body as {
    name: string;
    contact: string;
    product: string;
    days: number;
    action: string;
    reason: string;
    mode: string;
    token: string;
    amount: number;
    salary: string;
    emi: string;
    score: string;
    matched: boolean;
    documents: boolean;
    cib: string;
  };
  if (!action) return { items: cases, rules };
  if (action === 'export')
    return [
      'reference,product,amount,stage',
      ...cases.map((c) => [c.ref, c.product, c.amount, c.stage].join(',')),
    ].join('\n');
  if (action === 'invite' || operation === 'resend') {
    const c = cases.find((c) => c.ref === id) || {
      ...example(0),
      name: input.name,
      product: input.product,
      ref: 'LN-R-SAMPLE-' + cases.length,
      stage: 'Invited',
      count: 0,
      verification: undefined,
      ledger: undefined,
      checks: [],
      documents: [],
      submitted: undefined,
      eligible: false,
      score: null,
      debt: null,
      file: 'none' as const,
    };
    if (!id) cases.unshift(c);
    return {
      url: 'apply/' + c.ref,
      contact: 'sample@example.test',
      ref: c.ref,
      expires: now() + (input.days || 7) * 86400,
    };
  }
  if (action === 'case') {
    const c = cases.find((c) => c.ref === id)!;
    if (operation === 'verify') {
      const v = {
        salary: +input.salary,
        emi: +input.emi,
        score: +input.score,
        matched: input.matched,
        documents: input.documents,
        cib: input.cib,
        reason: input.reason,
        by: maker,
      };
      c.verification = v;
      c.score = v.score;
      c.debt = Math.round(((v.emi + c.monthly) * 100) / v.salary);
      c.eligible =
        v.score >= 70 &&
        c.debt < 50 &&
        c.amount <= 2.5 * v.salary &&
        v.matched &&
        v.documents &&
        v.cib === 'Clear';
      c.stage = 'Under review';
    } else if (operation === 'decision' && actor === checker) {
      c.stage = input.action === 'offer' ? 'Offered' : input.action === 'hold' ? 'On hold' : 'Declined';
      c.decision = { by: checker, reason: input.reason };
      if (c.stage === 'Offered') c.offered = now();
    }
    if (operation) c.events!.push({ actor, event: operation, at: now() });
    return c;
  }
  if (action === 'open') {
    if (input.mode === 'apply' || !active)
      active = application(cases.find((c) => input.token === c.ref) || cases[0]);
    return active;
  }
  if (action === 'send') {
    const form = body as FormData;
    const c = cases.find((c) => c.ref === form.get('token')) || {
      ...example(0),
      name: 'Sample Applicant',
      ref: 'LN-R-SAMPLE-' + cases.length,
    };
    if (!cases.includes(c)) cases.unshift(c);
    const has = form.has('ledger_consent') && form.get('ledger_consent') === 'true';
    const product = String(form.get('product')),
      amount = Number(form.get('amount')),
      months = Number(form.get('months'));
    Object.assign(c, {
      product,
      amount,
      months,
      monthly: pay(amount, rules[product].rate, months),
      rate: rules[product].rate,
      submitted: now(),
      stage: 'Under review',
      verification: undefined,
      score: null,
      debt: null,
      eligible: false,
      count: 4,
      documents: example(0).documents,
      file: has ? 'review' : 'none',
      ledger: has ? structuredClone(ledger) : undefined,
      checks: has ? checks : [],
    });
    active = { ...application(c), stage: 'Under review', received: now(), ledger: has ? ledger : null };
    return { token: c.ref };
  }
  if (action === 'respond' && active) {
    if (input.action === 'simulate') {
      active.stage = 'Offered';
      active.offer = offer(active, !!active.ledger);
      active.verified = true;
    }
    if (input.action === 'withdraw') active.ledger = null;
    if (input.action === 'accept') active.stage = 'Accepted';
    if (input.action === 'change') {
      active.stage = 'Under review';
      active.amount = input.amount;
      active.offer = undefined;
    }
    const c = cases.find((c) => active?.ref === c.ref)!;
    c.stage = active.stage;
    c.amount = active.amount;
    if (!active.ledger) {
      c.ledger = undefined;
      c.file = 'none';
      c.checks = [];
    }
    return active;
  }
  throw Error('Unknown sample application');
}
