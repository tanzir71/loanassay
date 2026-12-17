import { createContext, useContext } from 'react';
import type { Grade, CibCode } from '../components';
export type Check = {
  kind: string;
  party: string;
  condition: string;
  source: string;
  checks: string;
  days: number;
  enabled: boolean;
};
export type Product = {
  name: string;
  minimum: number;
  maximum: number;
  tenor: number;
  cover: number;
  checklist: Check[];
  version?: number;
};
export type Loan = {
  ref: string;
  name: string;
  product: string;
  branch: string;
  amount: number;
  stage: string;
  created: number;
  updated: number;
  revision: number;
  origin: string;
  maker: string;
  files: number;
  received: number;
  required: number;
  auth: number | null;
  cib: number | null;
  cash: number | null;
  worst: CibCode | 'BLW' | null;
  grade: Grade | null;
  risk: number | null;
  signal: string;
  levels?: string[];
  requests: number;
  minutes: number | null;
  cif: string;
  external: string;
};
export type Pack = {
  hash: string;
  missing: string[];
  matched: number;
  total: number;
  version: string;
  captured: string;
};
export type Document = {
  pack?: Pack;
  hints?: Record<string, unknown>[];
  id: string;
  sha: string;
  file: string;
  kind: string;
  fields: Record<string, string | number>;
  pages: number;
  version: number;
  reader: string;
  source: string;
  date: number;
  score: number | null;
  verified: string;
  signals: string[][];
  folder: string;
  scan: string;
  note?: string;
  superseded?: boolean;
  text?: string;
};
export type Metric = { label: string; viz: string; filter?: string; product?: string; limit?: number };
export type Queue = {
  items: Loan[];
  products: Record<string, Product>;
  types: string[];
  layouts: Record<string, Metric[] | null>;
  roles: string[];
  system: string;
  pending: number;
  lastPull: number;
  dead?: number;
};
export type Upload = {
  documents: Document[];
  sheets: Record<string, string[][]>;
  matches: { name: string; ref: string }[];
};
export type Desk = Queue &
  Upload & {
    reload: () => void;
    intake: (files: File[], target?: string) => void;
    change: (docs: Document[]) => void;
    pendingFile: string;
    source: string;
    clear: () => void;
    pick: (target?: string) => void;
    search: string;
    query: (s: string) => void;
    customize: () => void;
  };
export const DeskContext = createContext<Desk>(null!);
export const useDesk = () => useContext(DeskContext);
export const open = (row: Loan) => !['Approved', 'Rejected'].includes(row.stage);
export const flagged = (row: Loan) => !!row.levels?.length;
export const review = (row: Loan) =>
  ['Under review', 'With checker', 'Flagged', 'Committee'].includes(row.stage);
export const age = (r: Loan) => Math.floor((Date.now() / 1000 - r.created) / 86400);
export const stages = [
  'Under review',
  'Awaiting docs',
  'With checker',
  'Approved',
  'Rejected',
  'Flagged',
  'Committee',
];
export const palette = [
  'var(--navy)',
  '#98a7ba',
  'var(--teal)',
  'var(--green)',
  'var(--red)',
  'var(--la-orange)',
  'var(--amber)',
];
export const severity = ['Critical', 'High', 'Medium', 'Low'];
export const severityInk = ['var(--red)', 'var(--la-orange)', 'var(--amber)', 'var(--teal)'];
export const ink = (v: number) =>
  v < 40 ? 'var(--red)' : v < 70 ? 'var(--la-orange)' : v < 85 ? 'var(--teal)' : 'var(--green)';
export const codes = ['UC', 'SMA', 'SS', 'DF', 'BL', 'BLW'] as const;
export const classInk = [
  'var(--green)',
  'var(--amber)',
  'var(--la-orange)',
  'var(--red)',
  'var(--red)',
  'var(--red)',
];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
export const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export const legalForms = ['Proprietorship', 'Limited company', 'Partnership', 'Individual', 'Cooperative'];
export const template = [
  [
    'application_id',
    'business_name',
    'amount',
    'product',
    'branch_code',
    'legal_form',
    'e_tin',
    'owner_nid',
    'cif',
    'rm_id',
    'annual_turnover',
    'guarantor',
    'sister_concern',
    'established',
    'remarks',
  ],
  [
    'APP-TEST-1',
    'Sample Foods',
    4500000,
    'CMSME · Working capital',
    '0112',
    'Proprietorship',
    '',
    '',
    '',
    '',
    5400000,
    '',
    '',
    '',
    'Synthetic example',
  ],
];
