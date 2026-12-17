export type Rule = {
  minimum: number;
  maximum: number;
  terms: number[];
  rate: number;
  score: number;
  debt: number;
  multiple: number;
};
export type Rules = Record<string, Rule>;
export type Offer = {
  expires: number;
  monthly: number;
  rate: number;
  emi: number;
  salary: boolean[];
  bills: boolean[];
  agreement: string;
};
export type Month = {
  label: string;
  days: number;
  income: number;
  out: number;
  salary: number;
  emi: number;
  bills: boolean;
  late: boolean;
};
export type Application = {
  ref: string;
  product: string;
  amount: number;
  months: number;
  stage: string;
  rules: Rules;
  offer?: Offer;
  received?: number;
  verified?: boolean;
  bank: string;
  ledgerUrl: string;
  ledger?: { coverage: number; rows: number } | null;
};
export type RetailRow = {
  ref: string;
  name: string;
  at: number;
  branch: string;
  product: string;
  amount: number;
  stage: string;
  months: number;
  owner: string;
  revision: number;
  eligible: boolean;
  count: number;
  rate: number;
  monthly: number;
  score: number | null;
  debt: number | null;
  file: 'checked' | 'review' | 'none' | 'reading';
  offered?: number;
  submitted?: number;
};
export type RetailCase = RetailRow & {
  rules: Rules;
  documents?: { file: string; kind: string; id: string; pages: number }[];
  checks?: { title: string; detail: string; ok: boolean }[];
  ledger?: {
    spending?: Record<string, number>;
    months: Month[];
    coverage: number;
    rows: number;
    hash: string;
    emi: number;
    salary: number;
  };
  verification?: {
    salary: number;
    emi: number;
    score: number;
    matched: boolean;
    documents: boolean;
    cib: string;
    reason: string;
    by: string;
  };
  decision?: { by: string; reason: string };
  events?: { at: number; actor: string; event: string }[];
};
export type Link = { url: string; contact: string; ref: string; expires: number };
export const taka = (n: number) => '৳' + Math.round(n).toLocaleString('en-IN');
export const pay = (amount: number, rate: number, n: number) => {
  const r = rate / 1200;
  return Math.round((amount * r) / (1 - (1 + r) ** -n));
};
export const coverage = (months: { label: string; days: number }[]) =>
  months.map((m) => ({
    label: m.label,
    share: m.days / new Date(+m.label.slice(0, 4), +m.label.slice(5), 0).getDate(),
  }));

// Read quoted fields, including commas, line breaks and doubled quotes. Do not retain transaction rows.
export async function preview(file: File) {
  if (file.size > 8 * 1024 * 1024) throw Error('Select a CSV up to 8 MB.');
  const text = (await file.text()).replace(/^\uFEFF/, '') + '\n';
  const days = new Map<string, Set<number>>();
  let row: string[] = [],
    value = '',
    quoted = false,
    n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n')) {
      row.push(value.replace(/\r$/, ''));
      value = '';
      if (c === '\n') {
        if (row.length === 1 && !row[0]) {
          row = [];
          continue;
        }
        if (!n) {
          if (
            row.length !== 12 ||
            row.join(',') !==
              'date,time,amount,currency,country,type,source,description,from_account,from_sender,vendor_or_website,notes'
          )
            throw Error('Choose a Bengal Ledger CSV with its original headings.');
        } else {
          const [a, m, b] = row[0]
            .trim()
            .slice(0, 10)
            .replace(/[০-৯]/g, (v) => String(v.charCodeAt(0) - 2534))
            .split(/[/-]/)
            .map(Number);
          const [year, day] = a >= 1000 ? [a, b] : [b, a];
          if (
            row.length !== 12 ||
            !(year >= 1000 && m >= 1 && m <= 12 && day >= 1 && day <= new Date(year, m, 0).getDate()) ||
            !Number.isFinite(Number(row[2].replaceAll(',', ''))) ||
            !['BDT', 'TK', '৳'].includes(row[3].trim().toUpperCase()) ||
            !['income', 'expense'].includes(row[5].toLowerCase().trim())
          )
            throw Error('Check the date, amount and currency in row ' + (n + 1));
          const key = year + '-' + String(m).padStart(2, '0');
          if (!days.has(key)) days.set(key, new Set<number>());
          days.get(key)!.add(day);
        }
        row = [];
        n++;
      }
    } else value += c;
  }
  const keys = [...days.keys()].sort();
  const index = (k: string) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5));
  if (quoted || n < 2 || n > 50001 || index(keys.at(-1)!) - index(keys[0]) > 11)
    throw Error('Choose a complete CSV with at most 12 calendar months and 50,000 rows.');
  return {
    name: file.name,
    size: Math.ceil(file.size / 1024) + ' KB',
    rows: n - 1,
    months: keys.map((label) => ({ label, days: days.get(label)!.size })),
  };
}
