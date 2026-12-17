import { createContext, useContext } from 'react';
import type { Loan, Document, Product, codes } from './model';
export type Code = (typeof codes)[number];
export type Action = { state: string; reason: string; by: string; at: number; operation: string };
export type Flag = {
  source: string;
  id: string;
  message: string;
  code: string;
  level: string;
  review: Action | null;
};
export type Facility = {
  kind: string;
  lender: string;
  code: Code;
  history: string[];
  limit: number;
  outstanding: number;
  overdue: number;
};
export type Party = {
  name: string;
  type: string;
  date: number;
  code: Code;
  facilities: Facility[];
  npi: number;
  recentNpi: number;
  requests: number;
  rescheduled: number;
  terminated: number;
  pg: number;
  forced: boolean;
  stay: boolean;
  days: number;
  emi: number;
  vintages: number[];
  extra: Record<string, number>;
};
export type Flow = { month: string; credit: number; debit: number; balance: number };
export type Rules = {
  version: number;
  weights: Record<string, number>;
  threshold: number;
  maxAge: number;
  reject: string[];
  refer: string[];
  bands: number[];
  parameters: [string, number, number, number, number][];
};
export type Detail = Omit<Loan, 'requests'> & {
  legal: string;
  tin: string;
  nid: string;
  secured: boolean;
  rm: string;
  remarks: string;
  policy: Product;
  rules: Rules;
  needed: string[];
  missing: string[];
  recommendation: Action | null;
  history: Action[];
  requests: Action[];
  packs?: import('./model').Pack[];
  documents: Document[];
  flags: Flag[];
  parties: Party[];
  flows: Flow[];
  financial: Record<string, number>;
  partyScores: {
    balance: number;
    limit: number;
    overdue: number;
    score: number;
    worst: Code;
    points: number[];
    values: number[];
  }[];
  factors: (number | null)[];
  weights: number[];
  dscr: number | null;
  cover: number;
  referral: boolean;
  blocked: boolean;
  sampleScores?: number[];
};
export const CaseContext = createContext<{
  c: Detail;
  save: (operation: string, data: object) => Promise<void>;
  jump: (tab: string) => void;
  editable: boolean;
  closed: boolean;
}>(null!);
export const useCase = () => useContext(CaseContext);
export const date = (n: number) => (n ? new Date(n * 1000).toISOString().slice(0, 10) : '');
export const decisionWords: Record<string, string> = {
  recommend: 'Recommendation',
  decision: 'Checker decision',
  request: 'Documents requested',
  attach: 'New files added',
  verify: 'Issuer check',
  label: 'Document relabelled',
  review: 'Signal reviewed',
  financial: 'Financial inputs updated',
  manual: 'Manual sync',
  cib: 'CIB report updated',
};
export const financialNames: Record<string, string> = {
  turnover: 'Annual turnover ৳',
  tax: 'Reported tax income ৳',
  net: 'Net operating income ৳',
  debt: 'Debt service ৳',
  collateral: 'Collateral value ৳',
  sector: 'Sector score · 0–100',
  management: 'KYC and management · 0–100',
};
